# انتشار Gold Predictor با ذخیره نتایج ناشناس

این نسخه علاوه بر دریافت امن قیمت طلا، نتیجه هر بازی را **فقط پس از پاسخ به سؤال نهایی** در Cloudflare D1 ذخیره می‌کند. نام، ایمیل، شماره تلفن یا IP کاربران در جدول بازی ذخیره نمی‌شود.

## فایل‌ها
- `index.html` — بازی
- `functions/api/gold.js` — دریافت قیمت از Metals.Dev
- `functions/api/results.js` — ثبت نتیجه تکمیل‌شده و پاسخ‌های بازی
- `functions/api/admin/` — APIهای محافظت‌شده پنل مدیریت
- `functions/_lib/admin-auth.js` — اعتبارسنجی امضای JWT مربوط به Cloudflare Access
- `admin.html` — پنل مدیر
- `migrations/0001_init.sql` — ساخت جدول D1

## ۱) انتشار فایل‌ها
محتویات این پوشه را در ریشه مخزن GitHub پروژه قبلی قرار بده (فایل‌های قبلی را با این نسخه جایگزین کن) و در Cloudflare Pages متصل به GitHub منتشر کن.

تنظیمات Build برای پروژه بدون فریم‌ورک:
- Framework preset: None
- Build command: خالی
- Build output directory: `.`
- Root directory: `/` یا خالی (ریشه مخزن)

## ۲) ساخت پایگاه داده D1
1. Cloudflare Dashboard → Workers & Pages → D1 → Create database.
2. نامی مثل `gold-game-results` انتخاب کن.
3. وارد دیتابیس شو و بخش Console را باز کن.
4. محتوای فایل `migrations/0001_init.sql` را اجرا کن.
5. به Pages project → Settings → Functions → D1 database bindings برو.
6. یک binding با متغیر دقیق `DB` به دیتابیس ساخته‌شده وصل کن.
7. پروژه را Redeploy کن.

## ۳) اتصال امن پنل مدیر با Cloudflare Access
پنل مدیریت با رمز داخل سایت ساخته نشده؛ احراز هویت را Cloudflare Access انجام می‌دهد و سرور امضای JWT را هم بررسی می‌کند.

1. Cloudflare Zero Trust → Access → Applications → Add an application → Self-hosted.
2. دامنه سایت را انتخاب کن و دو مسیر را در برنامه محافظت‌شده قرار بده:
   - `your-domain.example/admin.html`
   - `your-domain.example/api/admin/*`
   اگر داشبورد امکان چند مسیر در یک برنامه را نداد، دو Self-hosted application بساز و برای هر دو همان Policy را اعمال کن.
3. یک Allow policy بساز که فقط ایمیل حساب خودت (یا افراد مورداعتماد مدیر) اجازه ورود داشته باشد. Policy عمومی یا ایمیل همه را مجاز نکن.
4. از جزئیات برنامه Access مقدار **Application Audience (AUD) Tag** را بردار.
5. مقدار team domain را از آدرس Zero Trust خودت بردار؛ مانند `my-team.cloudflareaccess.com` (بدون https).

## ۴) تنظیم متغیرهای Pages
در Pages project → Settings → Variables and Secrets این موارد را اضافه کن:

| نام | نوع | مقدار |
|---|---|---|
| `METALS_API_KEY` | Secret | کلید جدید Metals.Dev |
| `CF_ACCESS_TEAM_DOMAIN` | Variable | دامنه تیم Access، مثل `my-team.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Secret یا Variable | مقدار AUD Tag برنامه Access |

سپس Redeploy کن. مقدارها را در HTML یا GitHub قرار نده.

## ۵) استفاده
- کاربران بازی را مثل قبل انجام می‌دهند؛ فقط با پاسخ نهایی، نتیجه و تمام پاسخ‌ها به شکل ناشناس ذخیره می‌شود.
- پنل مدیر: `https://your-domain.example/admin.html`
- فهرست، آمار، فیلتر تاریخ، جزئیات پاسخ‌ها و خروجی CSV در پنل موجود است.
- CSV خروجی صفحه جاری را دانلود می‌کند؛ برای خروجی همه نتایج، تعداد صفحات را در پنل مرور کن و هر صفحه را جداگانه خروجی بگیر.

## حریم خصوصی و محدودیت‌ها
- در جدول نتایج هیچ نام، ایمیل، شماره تلفن یا IP ذخیره نمی‌شود.
- Cloudflare ممکن است طبق تنظیمات و سیاست‌های خودش لاگ‌های فنی درخواست را نگهداری کند؛ این پروژه آن‌ها را در جدول نتایج کپی نمی‌کند.
- endpoint ثبت نتیجه عمومی است؛ اعتبارسنجی ساختار و محدودیت تعداد پاسخ دارد، اما برای وب‌سایت پرترافیک بهتر است Cloudflare Turnstile و Rate Limiting هم اضافه شود تا از ارسال خودکار/هرزنامه جلوگیری شود.
- آمار بالای پنل، آمار کلی دیتابیس را نشان می‌دهد؛ فیلتر تاریخ روی فهرست نتایج اعمال می‌شود.
- اگر ذخیره‌سازی موقتاً خطا بدهد، صفحه نتیجه همچنان نمایش داده می‌شود و خطا در Console مرورگر ثبت می‌شود؛ بازی کاربر مختل نمی‌شود.

## کلید Metals.Dev
اگر کلید قبلی زمانی در HTML عمومی قرار گرفته، آن را افشاشده فرض کن و در پنل Metals.Dev باطل/تعویض کن. فقط کلید جدید را به‌عنوان Secret با نام `METALS_API_KEY` ذخیره کن.
