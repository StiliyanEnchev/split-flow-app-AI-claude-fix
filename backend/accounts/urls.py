from django.urls import path

from . import views

urlpatterns = [
    path("create/", views.account_create, name="account-create"),
    path("login/", views.account_login, name="account-login"),
    path("me/", views.account_me, name="account-me"),
]
