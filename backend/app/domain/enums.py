from __future__ import annotations

from enum import StrEnum


class Industry(StrEnum):
    RESTAURANT_CAFE = "restaurant_cafe"
    BEAUTY_SALON = "beauty_salon"
    ECOMMERCE = "ecommerce"
    RETAIL = "retail"
    FITNESS_STUDIO = "fitness_studio"
    MEDICAL_CLINIC = "medical_clinic"
    EDUCATION = "education"
    DIGITAL_AGENCY = "digital_agency"
    PROFESSIONAL_SERVICES = "professional_services"
    FREELANCER = "freelancer"
    SUBSCRIPTION_BUSINESS = "subscription_business"
    OTHER = "other"


class BusinessModel(StrEnum):
    PRODUCT = "product"
    SERVICE = "service"
    SUBSCRIPTION = "subscription"
    MIXED = "mixed"


class EmployeeRange(StrEnum):
    SOLO = "1"
    TWO_TO_FIVE = "2_5"
    SIX_TO_FIFTEEN = "6_15"
    SIXTEEN_TO_FIFTY = "16_50"
    FIFTY_ONE_TO_TWO_HUNDRED = "51_200"
    OVER_TWO_HUNDRED = "200_plus"


class Currency(StrEnum):
    RUB = "RUB"
    USD = "USD"
    EUR = "EUR"
    AMD = "AMD"
    KZT = "KZT"


class BusinessGoal(StrEnum):
    INCREASE_REVENUE = "increase_revenue"
    INCREASE_PROFIT = "increase_profit"
    ATTRACT_CUSTOMERS = "attract_customers"
    IMPROVE_RETENTION = "improve_retention"
    REDUCE_EXPENSES = "reduce_expenses"
    AUTOMATE_OPERATIONS = "automate_operations"


class Challenge(StrEnum):
    NOT_ENOUGH_NEW_CUSTOMERS = "not_enough_new_customers"
    CUSTOMERS_RARELY_RETURN = "customers_rarely_return"
    LOW_AVERAGE_ORDER = "low_average_order"
    HIGH_ADVERTISING_COST = "high_advertising_cost"
    TOO_MUCH_MANUAL_WORK = "too_much_manual_work"
    HIGH_OPERATING_EXPENSES = "high_operating_expenses"
    LOW_CONVERSION = "low_conversion"
    CANCELLATIONS_AND_NO_SHOWS = "cancellations_and_no_shows"
    RETENTION_DIFFICULTY = "retention_difficulty"
    NOT_ENOUGH_TIME = "not_enough_time"
    UNSURE_WHERE_TO_START = "unsure_where_to_start"


APPOINTMENT_INDUSTRIES = frozenset(
    {
        Industry.BEAUTY_SALON,
        Industry.FITNESS_STUDIO,
        Industry.MEDICAL_CLINIC,
        Industry.EDUCATION,
    }
)
