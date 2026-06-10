from sqlalchemy.orm import DeclarativeBase, declared_attr


class Base(DeclarativeBase):
    """
    Base class for all SQLAlchemy database models.
    Provides automatic table name derivation.
    """

    id: any  # Defined in sub-classes, but specified here for IDE type hinting

    @declared_attr.directive
    def __tablename__(cls) -> str:
        # Derived table name from the class name (e.g. UserAccount -> user_account)
        import re

        name = cls.__name__
        return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()
