from django.core.management.base import BaseCommand
from django.db import transaction

from apps.demo_i18n import DISHES, category_translations, dish_translations
from apps.models import Category, Dish, OrderItem, RestaurantSettings, Table

# category -> [(name, price, weight, image file in media/dishes/)]
MENU = {
    'Salads': [
        ('Sea Caprice', 52000, '250 g', 'seafood-salad.jpg'),
        ('Caesar', 38000, '250 g', 'caesar.jpg'),
        ('Greek salad', 36000, '250 g', 'greek-salad.jpg'),
    ],
    'Soups': [
        ('Lagman', 35000, '400 g', 'lagman.jpg'),
        ('Tom Yum', 48000, '400 g', 'tom-yum.jpg'),
        ('Minestrone', 32000, '400 g', 'minestrone.jpg'),
    ],
    'Main dishes': [
        ('Ribeye Steak', 145000, '300 g', 'steak.jpg'),
        ('Spaghetti Carbonara', 55000, '320 g', 'carbonara.jpg'),
        ('Pizza Margherita', 65000, '30 cm', 'pizza.jpg'),
        ('Shashlik', 15000, '1 pc', 'shashlik.jpg'),
        ('Manti', 40000, '5 pcs', 'manti.jpg'),
    ],
    'Drinks': [
        ('Coca-Cola', 12000, '500 ml', 'coca-cola.jpg'),
        ('Pepsi', 12000, '500 ml', 'pepsi.jpg'),
        ('Fanta', 12000, '500 ml', 'fanta.jpg'),
        ('Compote', 12000, '300 ml', 'compote.jpg'),
    ],
    'Desserts': [
        ('Tiramisu', 35000, '150 g', 'tiramisu.jpg'),
        ('Napoleon', 25000, '1 pc', 'napoleon.jpg'),
        ('Chak-chak', 20000, '150 g', 'chak-chak.jpg'),
    ],
}
# Dropped from the demo menu: deleted if never ordered, otherwise hidden to keep order history.
RETIRED = ['Achichuk', 'Plov', 'Mastava', 'Green tea']

TABLES = [  # number, seats, zone, x, y, shape
    (1, 2, 'Hall', 12, 15, 'round'), (2, 2, 'Hall', 12, 45, 'round'), (3, 4, 'Hall', 40, 20, 'square'),
    (4, 4, 'Hall', 40, 55, 'square'), (5, 6, 'Hall', 68, 35, 'rectangle'), (6, 4, 'Terrace', 15, 82, 'square'),
    (7, 4, 'Terrace', 45, 85, 'square'), (8, 8, 'VIP', 82, 80, 'rectangle'),
]


class Command(BaseCommand):
    help = 'Create or update the demo menu, tables and settings.'

    @transaction.atomic
    def handle(self, *args, **opts):
        cfg = RestaurantSettings.load()
        if not cfg.phone:
            cfg.name, cfg.phone, cfg.address = 'MenuGo Cafe', '+998901234567', 'Tashkent, Amir Temur 1'
            cfg.save()

        for i, (cat, dishes) in enumerate(MENU.items()):
            c, _ = Category.objects.update_or_create(
                name=cat, defaults={'order': i, 'translations': category_translations(cat)})
            for j, (name, price, weight, image) in enumerate(dishes):
                english = DISHES.get(name, {}).get('en', (name, ''))[1]
                dish, created = Dish.objects.get_or_create(category=c, name=name, defaults={
                    'price': price, 'weight': weight, 'image': f'dishes/{image}'})
                dish.order, dish.is_available = j, True
                dish.description = english or dish.description
                dish.translations = dish_translations(name, weight)
                if not dish.image:
                    dish.image = f'dishes/{image}'
                dish.save()

        for name in RETIRED:
            for dish in Dish.objects.filter(name=name):
                if OrderItem.objects.filter(dish=dish).exists():
                    dish.is_available = False
                    dish.save(update_fields=['is_available'])
                else:
                    dish.delete()

        for n, seats, zone, x, y, shape in TABLES:
            Table.objects.get_or_create(number=n, defaults={
                'seats': seats, 'zone': zone, 'pos_x': x, 'pos_y': y, 'shape': shape})
        self.stdout.write(self.style.SUCCESS('Demo data is up to date.'))
