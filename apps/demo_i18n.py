CATEGORIES = {
    'Salads': {'uz': 'Salatlar', 'ru': 'Салаты', 'en': 'Salads'},
    'Soups': {'uz': "Sho'rvalar", 'ru': 'Супы', 'en': 'Soups'},
    'Main dishes': {'uz': 'Asosiy taomlar', 'ru': 'Основные блюда', 'en': 'Main dishes'},
    'Drinks': {'uz': 'Ichimliklar', 'ru': 'Напитки', 'en': 'Drinks'},
    'Desserts': {'uz': 'Shirinliklar', 'ru': 'Десерты', 'en': 'Desserts'},
}

# name -> lang -> (name, description)
DISHES = {
    'Achichuk': {
        'uz': ('Achchiq-chuchuk', "Yangi pomidor, bodring va piyozdan tayyorlangan klassik o'zbek salati."),
        'ru': ('Ачичук', 'Классический узбекский салат из свежих помидоров, огурцов и лука.'),
        'en': ('Achichuk', 'Classic Uzbek salad of fresh tomatoes, cucumbers and onion.'),
    },
    'Caesar': {
        'uz': ('Sezar', 'Tovuq, kruton, parmezan va maxsus sous bilan.'),
        'ru': ('Цезарь', 'С курицей, гренками, пармезаном и фирменным соусом.'),
        'en': ('Caesar', 'With chicken, croutons, parmesan and house dressing.'),
    },
    'Lagman': {
        'uz': ("Lag'mon", "Qo'lda cho'zilgan ugra, mol go'shti va sabzavotlar bilan."),
        'ru': ('Лагман', 'Тянутая вручную лапша с говядиной и овощами.'),
        'en': ('Lagman', 'Hand-pulled noodles with beef and vegetables.'),
    },
    'Mastava': {
        'uz': ('Mastava', "Guruch, go'sht va sabzavotli quyuq sho'rva."),
        'ru': ('Мастава', 'Густой суп с рисом, мясом и овощами.'),
        'en': ('Mastava', 'Hearty rice soup with meat and vegetables.'),
    },
    'Plov': {
        'uz': ('Palov', "Qozonda dimlangan guruch, mol go'shti, sabzi va no'xat."),
        'ru': ('Плов', 'Рис, томлённый в казане с говядиной, морковью и нутом.'),
        'en': ('Plov', 'Rice slow-cooked in a kazan with beef, carrots and chickpeas.'),
    },
    'Shashlik': {
        'uz': ('Shashlik', "Ko'mirda pishirilgan marinadlangan go'sht."),
        'ru': ('Шашлык', 'Маринованное мясо, приготовленное на углях.'),
        'en': ('Shashlik', 'Marinated meat grilled over charcoal.'),
    },
    'Manti': {
        'uz': ('Manti', "Bug'da pishirilgan, go'sht va piyozli xamir."),
        'ru': ('Манты', 'Паровые манты с мясом и луком.'),
        'en': ('Manti', 'Steamed dumplings filled with meat and onion.'),
    },
    'Green tea': {
        'uz': ("Ko'k choy", "Choynakda damlangan ko'k choy."),
        'ru': ('Зелёный чай', 'Зелёный чай, заваренный в чайнике.'),
        'en': ('Green tea', 'Green tea brewed in a teapot.'),
    },
    'Compote': {
        'uz': ('Kompot', 'Mevalardan tayyorlangan uy kompoti.'),
        'ru': ('Компот', 'Домашний компот из фруктов.'),
        'en': ('Compote', 'Homemade fruit compote.'),
    },
    'Chak-chak': {
        'uz': ('Chak-chak', 'Asal sharbatiga botirilgan qarsildoq xamir.'),
        'ru': ('Чак-чак', 'Хрустящее тесто в медовом сиропе.'),
        'en': ('Chak-chak', 'Crunchy dough bites in honey syrup.'),
    },
    'Napoleon': {
        'uz': ('Napoleon', 'Qatlamli xamir va qaymoqli krem.'),
        'ru': ('Наполеон', 'Слоёное тесто с заварным кремом.'),
        'en': ('Napoleon', 'Puff pastry layered with custard cream.'),
    },
    'Sea Caprice': {
        'uz': ('Morskoy kapriz', "Krevetka, kalmar, krab tayoqchalari va yangi ko'katlar, limonli sous bilan."),
        'ru': ('Морской каприз', 'Креветки, кальмар, крабовые палочки и свежая зелень с лимонным соусом.'),
        'en': ('Sea Caprice', 'Shrimp, squid, crab sticks and fresh greens with a lemon dressing.'),
    },
    'Greek salad': {
        'uz': ('Grek salati', "Pomidor, bodring, bolgar qalampiri, zaytun va feta pishlog'i."),
        'ru': ('Греческий салат', 'Помидоры, огурцы, болгарский перец, оливки и сыр фета.'),
        'en': ('Greek salad', 'Tomatoes, cucumber, bell pepper, olives and feta cheese.'),
    },
    'Tom Yum': {
        'uz': ('Tom Yam', "Krevetkali achchiq-nordon tay sho'rvasi, limon o'ti va kokos suti bilan."),
        'ru': ('Том Ям', 'Острый тайский суп с креветками, лемонграссом и кокосовым молоком.'),
        'en': ('Tom Yum', 'Spicy and sour Thai soup with shrimp, lemongrass and coconut milk.'),
    },
    'Minestrone': {
        'uz': ('Minestrone', "Makaron, loviya va mavsumiy sabzavotlardan italyan sho'rvasi."),
        'ru': ('Минестроне', 'Итальянский суп с пастой, фасолью и сезонными овощами.'),
        'en': ('Minestrone', 'Italian soup with pasta, beans and seasonal vegetables.'),
    },
    'Spaghetti Carbonara': {
        'uz': ('Karbonara spagetti', "Bekon, tuxum sarig'i, parmezan va qora murch bilan spagetti."),
        'ru': ('Спагетти карбонара', 'Спагетти с беконом, желтком, пармезаном и чёрным перцем.'),
        'en': ('Spaghetti Carbonara', 'Spaghetti with bacon, egg yolk, parmesan and black pepper.'),
    },
    'Ribeye Steak': {
        'uz': ('Ribay steyk', "Grilda pishirilgan mol go'shti steyki, brokkoli bilan."),
        'ru': ('Стейк рибай', 'Стейк из говядины на гриле с брокколи.'),
        'en': ('Ribeye Steak', 'Grilled beef ribeye served with broccoli.'),
    },
    'Pizza Margherita': {
        'uz': ('Margarita pitsa', 'Pomidor sousi, motsarella va yangi rayhon.'),
        'ru': ('Пицца Маргарита', 'Томатный соус, моцарелла и свежий базилик.'),
        'en': ('Pizza Margherita', 'Tomato sauce, mozzarella and fresh basil.'),
    },
    'Coca-Cola': {
        'uz': ('Coca-Cola', 'Muzdek, tetiklashtiruvchi gazlangan ichimlik.'),
        'ru': ('Coca-Cola', 'Освежающий газированный напиток со льдом.'),
        'en': ('Coca-Cola', 'Ice-cold, refreshing sparkling drink.'),
    },
    'Pepsi': {
        'uz': ('Pepsi', 'Muzdek kola ichimligi.'),
        'ru': ('Pepsi', 'Холодный газированный напиток с колой.'),
        'en': ('Pepsi', 'Chilled cola soft drink.'),
    },
    'Fanta': {
        'uz': ('Fanta', "Apelsin ta'mli gazlangan ichimlik."),
        'ru': ('Fanta', 'Газированный напиток со вкусом апельсина.'),
        'en': ('Fanta', 'Orange-flavoured sparkling drink.'),
    },
    'Tiramisu': {
        'uz': ('Tiramisu', "Maskarpone kremi, qahvaga botirilgan savoyardi va kakao."),
        'ru': ('Тирамису', 'Крем маскарпоне, савоярди в кофе и какао.'),
        'en': ('Tiramisu', 'Mascarpone cream, coffee-soaked ladyfingers and cocoa.'),
    },
}

UNITS = {
    'uz': {'g': 'g', 'ml': 'ml', 'cm': 'sm', 'pc': 'dona', 'pcs': 'dona'},
    'ru': {'g': 'г', 'ml': 'мл', 'cm': 'см', 'pc': 'шт', 'pcs': 'шт'},
    'en': {'g': 'g', 'ml': 'ml', 'cm': 'cm', 'pc': 'pc', 'pcs': 'pcs'},
}


def weight_in(lang, weight):
    amount, _, unit = weight.partition(' ')
    return f'{amount} {UNITS[lang].get(unit, unit)}'.strip() if unit else weight


def dish_translations(name, weight):
    texts = DISHES.get(name)
    if not texts:
        return {}
    return {
        lang: {'name': n, 'description': d, **({'weight': weight_in(lang, weight)} if weight else {})}
        for lang, (n, d) in texts.items()
    }


def category_translations(name):
    return {lang: {'name': n} for lang, n in CATEGORIES.get(name, {}).items()}
