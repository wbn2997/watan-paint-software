import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform, Share } from 'react-native';

import { getApiUrl } from '../api/client';
import { fetchCustomMixPdf, fetchFormulaPdf } from '../api/catalogApi';
import { strings } from '../constants/strings';
import type { CustomerCustomMix, CustomerFormula } from '../types/catalog';
import { formulaShareText } from './formulaMath';

function downloadOnWeb(bytes: ArrayBuffer, filename: string) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

async function writePdf(bytes: ArrayBuffer, filename: string): Promise<File> {
  const file = new File(Paths.cache, filename);
  if (file.exists) {
    file.delete();
  }
  file.create({ overwrite: true });
  await file.write(new Uint8Array(bytes));
  return file;
}

async function nativePdfFile(token: string, formula: CustomerFormula): Promise<File> {
  const filename = `${formula.color_code}-v${formula.version}.pdf`.replace(/\s+/g, '-');
  const url = `${getApiUrl()}/api/v1/customer/formulas/${formula.id}/pdf?target_volume=${formula.target_volume}`;
  try {
    return await File.downloadFileAsync(url, new File(Paths.cache, filename), {
      headers: { Authorization: `Bearer ${token}` },
      idempotent: true,
    });
  } catch {
    const { bytes, filename: remoteName } = await fetchFormulaPdf(token, formula.id, formula.target_volume);
    return writePdf(bytes, remoteName);
  }
}

export async function downloadFormulaPdf(token: string, formula: CustomerFormula): Promise<string> {
  if (Platform.OS === 'web') {
    const { bytes, filename } = await fetchFormulaPdf(token, formula.id, formula.target_volume);
    downloadOnWeb(bytes, filename);
    return filename;
  }
  const file = await nativePdfFile(token, formula);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/pdf',
      dialogTitle: strings.downloadPdf,
      UTI: 'com.adobe.pdf',
    });
  }
  return file.uri;
}

export async function shareFormula(token: string, formula: CustomerFormula): Promise<void> {
  const message = formulaShareText(formula);
  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: formula.name, text: message });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          throw error;
        }
      }
    }
    const shareUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    const opened = window.open(shareUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.assign(shareUrl);
    }
    try {
      await navigator.clipboard?.writeText(message);
    } catch {
      // Clipboard access is optional once WhatsApp share has been opened.
    }
    return;
  }

  try {
    const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
    if (await Linking.canOpenURL(whatsappUrl)) {
      await Linking.openURL(whatsappUrl);
      return;
    }
  } catch {
    // Fall back to the PDF or system share sheet if WhatsApp is unavailable.
  }

  const file = await nativePdfFile(token, formula);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/pdf',
      dialogTitle: strings.shareWhatsApp,
      UTI: 'com.adobe.pdf',
    });
    return;
  }
  await Share.share({ message, title: formula.name });
}

export async function downloadCustomMixPdf(token: string, mix: CustomerCustomMix): Promise<void> {
  const { bytes, filename } = await fetchCustomMixPdf(token, mix.id);
  if (Platform.OS === 'web') {
    downloadOnWeb(bytes, filename);
    return;
  }
  const file = await writePdf(bytes, filename);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/pdf',
      dialogTitle: strings.downloadPdf,
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function shareCustomMix(mix: CustomerCustomMix): Promise<void> {
  const message = [
    'WATAN Auto Refinish Paint — Customer Custom Mix',
    mix.name,
    `Total weight: ${mix.total_weight.toFixed(2)} g`,
    `Total volume: ${mix.total_volume.toFixed(4)} L`,
    `Estimated selling amount: Rs ${mix.estimated_cost.toFixed(2)}`,
    '',
    ...mix.lines.map(
      (line) =>
        `${line.tinter_code} ${line.tinter_description}: ${line.weight_g.toFixed(2)} g / ${line.volume_l.toFixed(4)} L`,
    ),
  ].join('\n');

  if (Platform.OS === 'web') {
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) window.location.assign(url);
    return;
  }
  try {
    const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
      return;
    }
  } catch {
    // Fall back to the native share sheet if WhatsApp is unavailable.
  }
  await Share.share({ message, title: mix.name });
}
