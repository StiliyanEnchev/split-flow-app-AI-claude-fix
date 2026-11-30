from django.urls import path

from . import views

urlpatterns = [
    path("bills/", views.bills, name="bills"),
    path("bills/leave/", views.bills_leave, name="bills-leave"),
    path("bills/<int:bill_id>/", views.bill_detail, name="bill-detail"),
    path("bills/<int:bill_id>/members/", views.member_add, name="member-add"),
    path("bills/<int:bill_id>/entries/", views.entry_create, name="entry-create"),
    path("bills/<int:bill_id>/close/", views.bill_close, name="bill-close"),
    path("bills/<int:bill_id>/reopen/", views.bill_reopen, name="bill-reopen"),
    path("entries/<int:entry_id>/", views.entry_detail, name="entry-detail"),
    path("transfers/<int:transfer_id>/paid/", views.transfer_paid, name="transfer-paid"),
]
