from django.db import migrations

EXPENSE = [
    "Food", "Transport", "Housing", "Utilities", "Shopping",
    "Health", "Entertainment", "Education", "Other",
]
INCOME = ["Salary", "Business", "Gift", "Investment", "Other"]


def seed(apps, schema_editor):
    Category = apps.get_model("finance", "Category")
    rows = [(name, "expense", False) for name in EXPENSE]
    rows += [(name, "income", False) for name in INCOME]
    rows += [("Transfer", "expense", True), ("Transfer", "income", True)]
    for name, kind, excluded in rows:
        Category.objects.update_or_create(
            user=None, name=name, type=kind, defaults={"excluded_from_reports": excluded}
        )


class Migration(migrations.Migration):
    dependencies = [("finance", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
