from datetime import time

from django.db import migrations

EMAIL = 'namuna.ofitsant@example.com'  # example.com: nobody can sign in with it


def add_sample_waiter(apps, schema_editor):
    User = apps.get_model('apps', 'User')
    Dish = apps.get_model('apps', 'Dish')
    # Only a restaurant that already has data gets the sample; a fresh or test database stays empty.
    if not Dish.objects.exists() or User.objects.filter(email=EMAIL).exists():
        return
    User.objects.create(
        email=EMAIL, password='!', is_waiter=True, first_name='Ali', last_name='Valiyev (namuna)',
        salary=4000000, work_days=[0, 1, 2, 3, 4], work_start=time(10, 0), work_end=time(18, 0))


class Migration(migrations.Migration):
    dependencies = [('apps', '0011_waiter_card')]
    operations = [migrations.RunPython(add_sample_waiter, migrations.RunPython.noop)]
