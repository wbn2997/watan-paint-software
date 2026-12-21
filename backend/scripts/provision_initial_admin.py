"""One-time Admin provisioning from environment variables. Never prints credentials."""

from app.core.config import settings
from app.services.provisioning import AdminProvisioningError, provision_initial_admin


def main() -> None:
    try:
        user = provision_initial_admin(
            name=settings.initial_admin_name,
            email=settings.initial_admin_email,
            password=settings.initial_admin_password,
        )
    except AdminProvisioningError as exc:
        print("provisioning_aborted", str(exc))
        raise SystemExit(2) from exc
    print("provisioning_created", user.email, user.role, user.status)


if __name__ == "__main__":
    main()
