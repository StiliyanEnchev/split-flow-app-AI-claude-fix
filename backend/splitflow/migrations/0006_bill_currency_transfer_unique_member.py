import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0003_alter_account_password'),
        ('splitflow', '0005_bill_spend'),
    ]

    operations = [
        migrations.AddField(
            model_name='bill',
            name='currency',
            field=models.CharField(
                choices=[('EUR', 'Euro (€)'), ('USD', 'US dollar ($)'), ('GBP', 'British pound (£)'), ('BGN', 'Bulgarian lev (лв)')],
                default='EUR',
                max_length=3,
            ),
        ),
        migrations.AddConstraint(
            model_name='billuser',
            constraint=models.UniqueConstraint(fields=('bill', 'user'), name='unique_member_per_bill'),
        ),
        migrations.CreateModel(
            name='Transfer',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('amount', models.DecimalField(decimal_places=2, max_digits=10)),
                ('is_paid', models.BooleanField(default=False)),
                ('paid_on', models.DateTimeField(blank=True, null=True)),
                ('bill', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='transfers', to='splitflow.bill')),
                ('from_user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='transfers_out', to='accounts.account')),
                ('to_user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='transfers_in', to='accounts.account')),
            ],
        ),
    ]
