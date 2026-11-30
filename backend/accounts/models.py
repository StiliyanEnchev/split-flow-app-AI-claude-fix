from django.db import models


class Account(models.Model):
    username = models.CharField(max_length=20, unique=True)
    password = models.CharField()  # always a hash, never the real password
    email = models.CharField(max_length=50, unique=True)

    # Lets Django REST Framework treat an Account as a logged-in user.
    is_authenticated = True
    is_anonymous = False

    def __str__(self):
        return self.username
