// Три языка. Ключ — русская строка из страницы или из ответа сервера; значения: украинский, английский.
const D = {
"Эффекты": ["Ефекти", "Effects"], "Как начать": ["Як почати", "Get started"], "Войти": ["Увійти", "Log in"],

"Создать аккаунт": ["Створити акаунт", "Create account"], "Мой аккаунт": ["Мій акаунт", "My account"], 




"Создай аккаунт": ["Створи акаунт", "Create an account"], "Придумай логин, укажи почту и пароль.": ["Придумай логін, вкажи пошту та пароль.", "Pick a username, enter your email and a password."],
"Поставь лаунчер": ["Встанови лаунчер", "Install the launcher"], 
"Войди и играй": ["Увійди та грай", "Log in and play"], "Введи логин и пароль в лаунчере, нажми «Играть». Остальное скачается само.": ["Введи логін і пароль у лаунчері, натисни «Грати». Решта завантажиться сама.", "Enter your username and password in the launcher and press Play. The rest downloads by itself."],
"PUZZI Visuals не связан с Mojang и Microsoft.": ["PUZZI Visuals не пов’язаний з Mojang і Microsoft.", "PUZZI Visuals is not affiliated with Mojang or Microsoft."],
"Язык": ["Мова", "Language"], "Как вернуть доступ": ["Як повернути доступ", "How to get back in"], "Письмо": ["Лист", "Email"], "Код": ["Код", "Code"],
"Логин или почта": ["Логін або пошта", "Username or email"], "Логин": ["Логін", "Username"], "От 3 до 20 символов: A-Z, 0-9 и _": ["Від 3 до 20 символів: A-Z, 0-9 і _", "3 to 20 characters: A-Z, 0-9 and _"],
"Почта": ["Пошта", "Email"], "Пароль": ["Пароль", "Password"], "Новый пароль": ["Новий пароль", "New password"], "Текущий пароль": ["Поточний пароль", "Current password"], "Повтори пароль": ["Повтори пароль", "Repeat password"], "Показать пароль": ["Показати пароль", "Show password"],
"Минимум 8 символов и 3 типа из 4: заглавные, строчные, цифры, знаки": ["Мінімум 8 символів і 3 типи з 4: великі, малі, цифри, знаки", "At least 8 characters and 3 of 4 types: uppercase, lowercase, digits, symbols"],
"Согласен на обработку данных.": ["Згоден на обробку даних.", "I agree to my data being processed."], "Что мы храним": ["Що ми зберігаємо", "What we store"],
"или": ["або", "or"], "Не помню пароль": ["Не пам’ятаю пароль", "Forgot password"],
"С возвращением": ["З поверненням", "Welcome back"], "Тот же аккаунт, что в лаунчере.": ["Той самий акаунт, що в лаунчері.", "The same account as in the launcher."],
"Новый аккаунт": ["Новий акаунт", "New account"], "С ним ты войдёшь и на сайте, и в лаунчере.": ["З ним ти увійдеш і на сайті, і в лаунчері.", "Use it on the website and in the launcher."], "Уже есть аккаунт": ["Вже є акаунт", "I have an account"],
"Придумай новый пароль. После этого ты сразу войдёшь.": ["Придумай новий пароль. Після цього ти одразу увійдеш.", "Choose a new password. You'll be logged in right after."], "Сохранить пароль": ["Зберегти пароль", "Save password"], "Вернуться ко входу": ["Повернутися до входу", "Back to login"],
"Забыл пароль?": ["Забув пароль?", "Forgot your password?"], "Напиши логин или почту, пришлём код для нового пароля.": ["Напиши логін або пошту, надішлемо код для нового пароля.", "Enter your username or email and we'll send a code to set a new password."], "Код из письма": ["Код із листа", "Code from the email"],
"Бот пришлёт код, если Telegram привязан к аккаунту.": ["Бот надішле код, якщо Telegram прив’язаний до акаунта.", "The bot will send a code if Telegram is linked to your account."], "Получить код": ["Отримати код", "Get code"],
"Если Telegram привязан, бот уже прислал код. Он работает 10 минут.": ["Якщо Telegram прив’язаний, бот уже надіслав код. Він діє 10 хвилин.", "If Telegram is linked, the bot has sent a code. It works for 10 minutes."], "Код из Telegram": ["Код з Telegram", "Code from Telegram"],
"Нужен код, который был показан при регистрации.": ["Потрібен код, який було показано під час реєстрації.", "You need the code shown when you signed up."], "Код восстановления": ["Код відновлення", "Recovery code"],
"Проверь почту": ["Перевір пошту", "Check your email"], "Если такой аккаунт есть, код уже в письме. Он работает 1 час.": ["Якщо такий акаунт є, код уже в листі. Він діє 1 годину.", "If that account exists, the code is in your email. It works for 1 hour."], "Письма не видно? Gmail мог убрать его в «Промоакции» или «Оповещения». Ещё проверь «Спам».": ["Не бачиш листа? Gmail міг покласти його в «Промоакції» або «Сповіщення». Ще перевір «Спам».", "Can't see it? Gmail may have put it under Promotions or Updates. Check Spam too."], "Открыть «Вся почта» в Gmail": ["Відкрити «Уся пошта» в Gmail", "Open All Mail in Gmail"], "Отправить ещё раз": ["Надіслати ще раз", "Send again"],
"Ссылка не сработала": ["Посилання не спрацювало", "The link didn't work"], "Открой её из письма ещё раз или запроси новую.": ["Відкрий його з листа ще раз або запроси нове.", "Open it from the email again or request a new one."], "Запросить новую ссылку": ["Запросити нове посилання", "Request a new link"],
"Подтверждаю почту…": ["Підтверджую пошту…", "Confirming your email…"], "На главную": ["На головну", "Home"], "Почта подтверждена": ["Пошту підтверджено", "Email confirmed"], "Теперь по ней можно вернуть аккаунт, если забудешь пароль.": ["Тепер за нею можна повернути акаунт, якщо забудеш пароль.", "You can now use it to recover your account."],
"Аккаунт": ["Акаунт", "Account"], "Аккаунт создан:": ["Акаунт створено:", "Account created:"], "Устройств с лаунчером:": ["Пристроїв із лаунчером:", "Devices with the launcher:"], "В лаунчер ещё не входил": ["У лаунчер ще не входив", "Not logged in to the launcher yet"],
"Скачать лаунчер": ["Завантажити лаунчер", "Download launcher"], "Выйти": ["Вийти", "Log out"], "Почта не указана": ["Пошту не вказано", "No email added"], "Подтверждена": ["Підтверджена", "Confirmed"], "Не подтверждена, проверь письма": ["Не підтверджена, перевір листи", "Not confirmed, check your inbox"],
"Прислать письмо ещё раз": ["Надіслати лист ще раз", "Send the email again"], "Изменить почту": ["Змінити пошту", "Change email"], "Добавить почту": ["Додати пошту", "Add email"], "Сохранить почту": ["Зберегти пошту", "Save email"],
"Привязан. Если забудешь пароль, бот пришлёт код.": ["Прив’язаний. Якщо забудеш пароль, бот надішле код.", "Linked. If you forget your password, the bot will send a code."], "Привяжи, и бот пришлёт код, если забудешь пароль.": ["Прив’яжи, і бот надішле код, якщо забудеш пароль.", "Link it and the bot will send a code if you forget your password."], "Привязать Telegram": ["Прив’язати Telegram", "Link Telegram"], "Отвязать": ["Відв’язати", "Unlink"],
"Сменить пароль": ["Змінити пароль", "Change password"], "На остальных устройствах и в лаунчере нужно будет войти заново.": ["На інших пристроях і в лаунчері треба буде увійти знову.", "You'll need to log in again on other devices and in the launcher."],
"Удалить аккаунт": ["Видалити акаунт", "Delete account"], "Аккаунт удалится сразу, вернуть его нельзя.": ["Акаунт видалиться одразу, повернути його не можна.", "The account is deleted immediately and can't be restored."], "Удалить навсегда": ["Видалити назавжди", "Delete forever"],
"Сохрани код": ["Збережи код", "Save this code"], "С ним можно вернуть аккаунт, если забудешь пароль. Второй раз код не покажем.": ["З ним можна повернути акаунт, якщо забудеш пароль. Вдруге код не покажемо.", "It lets you recover the account if you forget your password. We won't show it again."], "Скопировать код": ["Скопіювати код", "Copy code"], "Код сохранён": ["Код збережено", "I saved the code"], "Скопировано": ["Скопійовано", "Copied"], "Код выделен, скопируй его": ["Код виділено, скопіюй його", "Code selected, copy it"],
"Какие данные мы храним": ["Які дані ми зберігаємо", "What data we store"], "Что лежит на сервере": ["Що лежить на сервері", "What's on the server"],
"Логин, почта, дата регистрации и дата согласия.": ["Логін, пошта, дата реєстрації та дата згоди.", "Username, email, sign-up date and consent date."],
"Пароль и код восстановления только в виде хеша: прочитать их не может никто, даже мы.": ["Пароль і код відновлення лише у вигляді хешу: прочитати їх не може ніхто, навіть ми.", "Your password and recovery code, only as hashes: nobody can read them, not even us."],
"Номер чата Telegram, если ты сам привязал бота.": ["Номер чату Telegram, якщо ти сам прив’язав бота.", "Your Telegram chat number, if you linked the bot."],
"Входы: где вошёл (сайт или лаунчер) и когда был последний раз. Через 90 дней без активности вход удаляется.": ["Входи: де увійшов (сайт чи лаунчер) і коли був востаннє. Через 90 днів без активності вхід видаляється.", "Logins: where (website or launcher) and when last used. They are removed after 90 days without activity."],
"Счётчик попыток входа с твоего адреса в интернете. Сам адрес хранится в виде хеша, до двух суток.": ["Лічильник спроб входу з твоєї адреси в інтернеті. Сама адреса зберігається у вигляді хешу, до двох діб.", "A count of login attempts from your IP address. The address is stored as a hash, for up to two days."],
"Зачем": ["Навіщо", "Why"], "Чтобы пускать тебя в аккаунт и помочь вернуть его, если забудешь пароль. Рекламу не шлём и данные не продаём.": ["Щоб пускати тебе в акаунт і допомогти повернути його, якщо забудеш пароль. Реклами не шлемо і дані не продаємо.", "To log you in and help you recover the account. We don't send ads or sell data."],
"Кто ещё их видит": ["Хто ще їх бачить", "Who else handles it"], "Сайт работает на серверах Cloudflare, она же проверяет, что ты не робот. Письма отправляет Brevo, коды в Telegram отправляет Telegram.": ["Сайт працює на серверах Cloudflare, вона ж перевіряє, що ти не робот. Листи надсилає Brevo, коди в Telegram надсилає Telegram.", "The site runs on Cloudflare, which also checks that you're not a robot. Emails are sent by Brevo, Telegram codes by Telegram."],
"Как удалить": ["Як видалити", "How to delete it"], "Открой аккаунт и нажми «Удалить аккаунт»: всё, что с ним связано, сотрётся сразу.": ["Відкрий акаунт і натисни «Видалити акаунт»: усе, що з ним пов’язано, зітреться одразу.", "Open your account and press «Delete account»: everything linked to it is erased immediately."],
"Проверка не загрузилась. Отключи блокировщик рекламы и обнови страницу.": ["Перевірка не завантажилась. Вимкни блокувальник реклами й онови сторінку.", "The check didn't load. Turn off your ad blocker and reload the page."],
"Пароли не совпадают": ["Паролі не збігаються", "Passwords don't match"], "Пароль сохранён": ["Пароль збережено", "Password saved"], "Письмо отправлено": ["Лист надіслано", "Email sent"], "Почта сохранена": ["Пошту збережено", "Email saved"], "Аккаунт удалён": ["Акаунт видалено", "Account deleted"], "Telegram отвязан": ["Telegram відв’язано", "Telegram unlinked"],
"Вопросы": ["Питання", "FAQ"],
"Меню": ["Меню", "Menu"],
"Главная": ["Головна", "Home"],
"Меню мода": ["Меню мода", "Mod menu"],
"Визуалы": ["Візуали", "Visuals"],
"Утилиты": ["Утиліти", "Utilities"],
"Эффекты, косметика и свой интерфейс для Minecraft. Лаунчер сам ставит игру, мод и обновления.": ["Ефекти, косметика та свій інтерфейс для Minecraft. Лаунчер сам ставить гру, мод і оновлення.", "Effects, cosmetics and a custom interface for Minecraft. The launcher installs the game, the mod and updates for you."],
"Всё уже внутри": ["Усе вже всередині", "It's all included"],
"Включай только то, что нравится: у каждой функции свои цвета, размеры и стили.": ["Вмикай лише те, що подобається: у кожної функції свої кольори, розміри та стилі.", "Turn on only what you like: every feature has its own colours, sizes and styles."],
"Лаунчер": ["Лаунчер", "Launcher"],
"Ставит Minecraft, Fabric и мод, а потом сам их обновляет.": ["Ставить Minecraft, Fabric і мод, а потім сам їх оновлює.", "Installs Minecraft, Fabric and the mod, then keeps them up to date."],
"Косметика": ["Косметика", "Cosmetics"],
"Крылья, плащи с физикой ткани, маски, шляпы и питомцы.": ["Крила, плащі з фізикою тканини, маски, капелюхи та улюбленці.", "Wings, capes with cloth physics, masks, hats and pets."],
"Эффекты на цели": ["Ефекти на цілі", "Target effects"],
"Вихрь, кольца, молнии, мечи, руны и ещё десять стилей Target ESP.": ["Вихор, кільця, блискавки, мечі, руни та ще десять стилів Target ESP.", "Vortex, rings, lightning, swords, runes and ten more Target ESP styles."],
"Неоновый контур": ["Неоновий контур", "Neon outline"],
"Светится вокруг игроков и мобов, а при ударе меняет цвет.": ["Світиться навколо гравців і мобів, а при ударі змінює колір.", "Glows around players and mobs and changes colour when you hit."],
"Своё меню игры": ["Своє меню гри", "Custom game menus"],
"Главное меню, миры, серверы и пауза в одном стиле.": ["Головне меню, світи, сервери та пауза в одному стилі.", "Main menu, worlds, servers and pause screen in one style."],
"Конфиги": ["Конфіги", "Configs"],
"Сохрани настройки и отправь другу кодом. Он вставит код, и у него будет так же.": ["Збережи налаштування і надішли другові кодом. Він вставить код, і в нього буде так само.", "Save your settings and send them to a friend as a code. They paste it and get the same look."],
"Один и тот же мир": ["Той самий світ", "The same world"],
"Потяни ползунок: слева с PUZZI, справа обычный Minecraft.": ["Потягни повзунок: ліворуч з PUZZI, праворуч звичайний Minecraft.", "Drag the slider: PUZZI on the left, plain Minecraft on the right."],
"Сравнить с PUZZI и без": ["Порівняти з PUZZI і без", "Compare with and without PUZZI"],
"Функций в моде": ["Функцій у моді", "Features"],
"Предметов косметики": ["Предметів косметики", "Cosmetic items"],
"Стилей Target ESP": ["Стилів Target ESP", "Target ESP styles"],
"Цена": ["Ціна", "Price"],
"Бесплатно": ["Безкоштовно", "Free"],
"Если Windows покажет синее окно, нажми «Подробнее», потом «Выполнить в любом случае»: у установщика пока нет цифровой подписи.": ["Якщо Windows покаже синє вікно, натисни «Докладніше», потім «Усе одно виконати»: інсталятор поки без цифрового підпису.", "If Windows shows a blue window, click “More info”, then “Run anyway”: the installer has no digital signature yet."],
"Для какой версии Minecraft?": ["Для якої версії Minecraft?", "Which Minecraft version?"],
"Java Edition 1.21.11 на Fabric. Лаунчер сам поставит игру и загрузчик.": ["Java Edition 1.21.11 на Fabric. Лаунчер сам поставить гру та завантажувач.", "Java Edition 1.21.11 on Fabric. The launcher installs the game and the loader."],
"На чём работает?": ["На чому працює?", "What does it run on?"],
"Windows 10 и 11. Java ставить не нужно, она уже внутри лаунчера.": ["Windows 10 і 11. Java ставити не треба, вона вже всередині лаунчера.", "Windows 10 and 11. You don't need Java, it comes with the launcher."],
"Можно играть на серверах?": ["Можна грати на серверах?", "Can I play on servers?"],
"Правила у каждого сервера свои. Перед игрой проверь, разрешены ли там визуальные моды.": ["Правила в кожного сервера свої. Перед грою перевір, чи дозволені там візуальні моди.", "Every server has its own rules. Check that visual mods are allowed before you join."],
"Другие игроки увидят мою косметику?": ["Інші гравці побачать мою косметику?", "Will other players see my cosmetics?"],
"Нет, её видишь только ты. Но те, кто тоже играет с PUZZI, увидят пазл возле твоего ника.": ["Ні, її бачиш лише ти. Але ті, хто теж грає з PUZZI, побачать пазл біля твого ніка.", "No, only you see them. Others who play with PUZZI will see a puzzle piece next to your name."],
"Это платно?": ["Це платно?", "Is it paid?"],
"Нет. Нужен только аккаунт.": ["Ні. Потрібен лише акаунт.", "No. You only need an account."],
"Собери свой Minecraft": ["Збери свій Minecraft", "Put your Minecraft together"],
"Установка занимает пару минут.": ["Встановлення займає кілька хвилин.", "Setup takes a couple of minutes."],
"Пароль от аккаунта PUZZI": ["Пароль від акаунта PUZZI", "Your PUZZI account password"],
"Письмо не отправилось. Попробуй позже.": ["Лист не надіслався. Спробуй пізніше.", "The email wasn't sent. Try again later."],
// скин
"Свой скин": ["Свій скін", "Your own skin"], "Поставь его на сайте или в лаунчере, и его увидят все, кто играет с PUZZI.": ["Постав його на сайті або в лаунчері, і його побачать усі, хто грає з PUZZI.", "Set it on the website or in the launcher and everyone who plays with PUZZI will see it."],
"Поставить скин": ["Поставити скін", "Set a skin"], "Примерить свой PNG": ["Приміряти свій PNG", "Try on your PNG"], "Скин, который можно покрутить": ["Скін, який можна покрутити", "A skin you can spin"],
"Пока ты играешь на сервере с модом: ник в виде хеша и надетая косметика. Стираются через пару минут после выхода.": ["Поки ти граєш на сервері з модом: нік у вигляді хешу та одягнена косметика. Стираються за кілька хвилин після виходу.", "While you play on a server with the mod: your nickname as a hash and the cosmetics you wear. Erased a few minutes after you leave."],
"Да, все, кто тоже играет с PUZZI: крылья, плащ, шляпу, питомца и скин. Остальные увидят обычного игрока. Если не хочешь показывать, выключи это в моде.": ["Так, усі, хто теж грає з PUZZI: крила, плащ, капелюх, улюбленця і скін. Решта побачить звичайного гравця. Якщо не хочеш показувати, вимкни це в моді.", "Yes, everyone who also plays with PUZZI: wings, cape, hat, pet and skin. Others see a regular player. If you don't want to show it, turn it off in the mod."],
"Скин в игре": ["Скін у грі", "In-game skin"], "Его видят все, кто играет с PUZZI Visuals, на любом сервере.": ["Його бачать усі, хто грає з PUZZI Visuals, на будь-якому сервері.", "Everyone who plays with PUZZI Visuals sees it, on any server."],
"Как скин выглядит в игре": ["Як скін виглядає у грі", "How the skin looks in the game"], "Перетащи сюда файл PNG 64×64 или выбери его кнопкой ниже.": ["Перетягни сюди файл PNG 64×64 або вибери його кнопкою нижче.", "Drop a 64×64 PNG file here or pick one with the button below."],
"Выбрать файл": ["Вибрати файл", "Choose a file"], "Выбрать другой файл": ["Вибрати інший файл", "Choose another file"], "Толщина рук": ["Товщина рук", "Arm width"], "Обычные руки": ["Звичайні руки", "Classic arms"], "Тонкие руки": ["Тонкі руки", "Slim arms"],
"Ник в игре": ["Нік у грі", "In-game nickname"], "Точно такой, как в лаунчере, вместе с большими буквами.": ["Точно такий, як у лаунчері, разом із великими літерами.", "Exactly as in the launcher, including capital letters."],
"Сохранить скин": ["Зберегти скін", "Save skin"], "Убрать скин": ["Прибрати скін", "Remove skin"], "Скин сохранён, в игре появится за минуту": ["Скін збережено, у грі з’явиться за хвилину", "Skin saved, it shows up in the game within a minute"], "Скин убран": ["Скін прибрано", "Skin removed"],
"Файл слишком большой": ["Файл завеликий", "The file is too big"], "Это не картинка PNG": ["Це не картинка PNG", "This isn't a PNG image"], "Скин должен быть 64×64 или 64×32": ["Скін має бути 64×64 або 64×32", "The skin must be 64×64 or 64×32"], "Пересохрани картинку без чересстрочной развёртки": ["Перезбережи картинку без черезрядкової розгортки", "Save the image again without interlacing"],
"Ник: от 3 до 16 символов, только A-Z, 0-9 и _": ["Нік: від 3 до 16 символів, лише A-Z, 0-9 і _", "Nickname: 3 to 16 characters, only A-Z, 0-9 and _"], "Этот ник занят другим аккаунтом": ["Цей нік зайнятий іншим акаунтом", "Another account uses this nickname"],
"Скин и ник в игре, если ты поставил скин. Скин виден всем, кто играет с PUZZI Visuals.": ["Скін і нік у грі, якщо ти поставив скін. Скін бачать усі, хто грає з PUZZI Visuals.", "Your skin and in-game nickname, if you set a skin. Everyone who plays with PUZZI Visuals can see the skin."],
// ответы сервера
"Сервер не отвечает. Попробуй ещё раз.": ["Сервер не відповідає. Спробуй ще раз.", "The server isn't responding. Try again."], "Нет связи с сервером. Проверь интернет.": ["Немає зв’язку із сервером. Перевір інтернет.", "Can't reach the server. Check your connection."],
"Неверный логин или пароль": ["Неправильний логін або пароль", "Wrong username or password"], "Неверный логин или код восстановления": ["Неправильний логін або код відновлення", "Wrong username or recovery code"], "Неверный или устаревший код": ["Неправильний або застарілий код", "Wrong or expired code"],
"Ссылка устарела или уже использована. Запроси новую.": ["Посилання застаріло або вже використане. Запроси нове.", "The link has expired or was already used. Request a new one."], "Ссылка повреждена. Открой её из письма ещё раз.": ["Посилання пошкоджене. Відкрий його з листа ще раз.", "The link is broken. Open it from the email again."],
"Этот логин уже занят": ["Цей логін уже зайнятий", "This username is taken"], "На эту почту уже есть аккаунт": ["На цю пошту вже є акаунт", "This email already has an account"], "Нужно войти": ["Потрібно увійти", "Please log in"], "Текущий пароль неверный": ["Поточний пароль неправильний", "The current password is wrong"],
"Писем уже много. Попробуй через час.": ["Листів уже багато. Спробуй за годину.", "Too many emails. Try again in an hour."], "Логин: от 3 до 20 символов, только A-Z, 0-9 и _": ["Логін: від 3 до 20 символів, лише A-Z, 0-9 і _", "Username: 3 to 20 characters, only A-Z, 0-9 and _"],
"Введи логин или почту": ["Введи логін або пошту", "Enter your username or email"], "Проверь адрес почты": ["Перевір адресу пошти", "Check the email address"], "Введи пароль": ["Введи пароль", "Enter your password"], "Введи код": ["Введи код", "Enter the code"], "Пароль: максимум 100 символов": ["Пароль: максимум 100 символів", "Password: 100 characters at most"],
"Пароль: минимум 8 символов и 3 типа из 4: заглавные, строчные, цифры, знаки": ["Пароль: мінімум 8 символів і 3 типи з 4: великі, малі, цифри, знаки", "Password: at least 8 characters and 3 of 4 types: uppercase, lowercase, digits, symbols"],
"Нужно согласие на обработку данных": ["Потрібна згода на обробку даних", "Please agree to data processing"], "Подтверди, что ты не робот": ["Підтверди, що ти не робот", "Confirm you're not a robot"], "Telegram сейчас недоступен": ["Telegram зараз недоступний", "Telegram is unavailable right now"],
};
const LANGS = ["ru", "uk", "en"];
let cur = null;
try { cur = localStorage.getItem("lang"); } catch {}
if (!LANGS.includes(cur)) { const n = (navigator.language || "ru").slice(0, 2); cur = n === "uk" ? "uk" : ["ru", "be", "kk"].includes(n) ? "ru" : "en"; }
export const lang = () => cur;
export function setLang(l) { cur = l; try { localStorage.setItem("lang", l); } catch {} }
export function t(ru) {
  const i = LANGS.indexOf(cur) - 1;
  if (i < 0) return ru;
  const m = /^Слишком много попыток\. Подожди (\d+) мин\.$/.exec(ru);
  if (m) return [`Забагато спроб. Зачекай ${m[1]} хв.`, `Too many attempts. Wait ${m[1]} min.`][i];
  return D[ru]?.[i] ?? ru;
}
const orig = new WeakMap();
/** поставить строку, которая сама переведётся при смене языка */
export function put(el, ru) { const n = document.createTextNode(t(ru)); orig.set(n, ru); el.replaceChildren(n); }
export function translate() {
  document.documentElement.lang = cur;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    if (n.parentElement.closest("[data-raw],script,option,#captcha")) continue;
    if (!orig.has(n)) { if (!n.data.trim()) continue; orig.set(n, n.data.trim()); }
    const s = t(orig.get(n));
    n.data = /^\s/.test(n.data) ? " " + s + (/\s$/.test(n.data) ? " " : "") : s + (/\s$/.test(n.data) ? " " : "");
  }
  for (const e of document.querySelectorAll("[aria-label]")) { if (!orig.has(e)) orig.set(e, e.getAttribute("aria-label")); e.setAttribute("aria-label", t(orig.get(e))); }
}
export const known = (s) => s in D; // для проверки, что всё переведено
