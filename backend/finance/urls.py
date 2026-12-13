from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("accounts", views.AccountViewSet)
router.register("categories", views.CategoryViewSet)
router.register("transactions", views.TransactionViewSet)
router.register("budgets", views.BudgetViewSet)

urlpatterns = [
    path("health/", views.health),
    path("me/", views.MeView.as_view()),
    path("reports/summary/", views.summary),
    path("reports/by-category/", views.by_category),
    path("reports/trend/", views.trend),
    *router.urls,
]
