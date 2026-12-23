from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('apps', '0008_booking_deposit'),
    ]

    operations = [
        migrations.DeleteModel(
            name='ChatMessage',
        ),
    ]
