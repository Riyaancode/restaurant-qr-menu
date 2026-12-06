import { createContext, useContext, useEffect, useState } from 'react'

const T = {
  en: {
    welcome: 'Welcome to', table: 'Table', floor: 'Floor', search: 'Search the menu…',
    add: 'Add', soldOut: 'Sold out', cart: 'Your order', viewCart: 'View order', items: 'items',
    total: 'Total', notes: 'Any request for the kitchen? (e.g. less spicy)', itemNote: 'Note',
    yourDetails: 'Your details (optional)', name: 'Name', phone: 'Phone', email: 'Email',
    detailsWhy: 'Get offers and order again faster next time.',
    consent: 'Yes, you can contact me about offers and updates.',
    placeOrder: 'Place order', placing: 'Sending…', close: 'Close', empty: 'Your cart is empty.',
    closed: 'Ordering is paused right now. Please ask a waiter.',
    invalid_table: 'This QR code is not active. Please ask a waiter.',
    unavailable: 'Sorry, just sold out:', too_many_pending: 'You have orders waiting for the kitchen. Please wait a moment.',
    network: 'No internet. Your cart is saved, try again.', unknown: 'Something went wrong. Please try again.',
    badPhone: 'Please check the phone number.', badEmail: 'Please check the email.',
    removedItems: 'Some items were removed because they are sold out:',
    orderNo: 'Order', eta: 'Estimated time', st_placed: 'Order sent', st_accepted: 'Accepted by kitchen',
    st_preparing: 'Being prepared', st_ready: 'Ready', st_served: 'Served', st_cancelled: 'Cancelled',
    almost: 'Almost there…', enjoy: 'Enjoy your meal!',
    callWaiter: 'Call waiter', askBill: 'Ask for bill', water: 'Water', requested: 'Request sent ✓',
    alreadyRequested: 'Already requested, someone is coming.', orderMore: 'Order more',
    rate: 'How was everything?', comment: 'Tell us more (optional)', send: 'Send', thanks: 'Thank you for your feedback!',
    reviewAsk: 'Glad you liked it! Would you share it on Google?', sorry: 'Sorry about that. The manager will see this today.',
    myOrders: 'My orders', allergens: 'Contains', spicy: 'Spicy', veg: 'Veg', popular: 'Popular', new: 'New',
    notConfigured: 'Supabase is not set up yet. Add your keys to .env (see README).',
    reason: 'Reason', loading: 'Loading…', all: 'All',
    picks: "Chef's picks", noMatch: 'Nothing matches that. Try another dish name.', yourOrder: 'Your order',
  },
  ur: {
    welcome: 'خوش آمدید', table: 'میز', floor: 'منزل', search: 'مینو میں تلاش کریں…',
    add: 'شامل کریں', soldOut: 'ختم', cart: 'آپ کا آرڈر', viewCart: 'آرڈر دیکھیں', items: 'آئٹمز',
    total: 'کل', notes: 'کچن کے لیے کوئی ہدایت؟ (مثلاً کم مرچ)', itemNote: 'نوٹ',
    yourDetails: 'آپ کی معلومات (اختیاری)', name: 'نام', phone: 'فون', email: 'ای میل',
    detailsWhy: 'آفرز حاصل کریں اور اگلی بار جلدی آرڈر کریں۔',
    consent: 'جی ہاں، آپ مجھ سے آفرز کے لیے رابطہ کر سکتے ہیں۔',
    placeOrder: 'آرڈر بھیجیں', placing: 'بھیجا جا رہا ہے…', close: 'بند کریں', empty: 'آپ کا کارٹ خالی ہے۔',
    closed: 'ابھی آرڈر بند ہیں۔ براہ کرم ویٹر سے رابطہ کریں۔',
    invalid_table: 'یہ QR کوڈ فعال نہیں۔ براہ کرم ویٹر سے پوچھیں۔',
    unavailable: 'معذرت، ابھی ختم ہو گیا:', too_many_pending: 'آپ کے آرڈر کچن کے انتظار میں ہیں۔ تھوڑا انتظار کریں۔',
    network: 'انٹرنیٹ نہیں ہے۔ آپ کا کارٹ محفوظ ہے، دوبارہ کوشش کریں۔', unknown: 'کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔',
    badPhone: 'فون نمبر چیک کریں۔', badEmail: 'ای میل چیک کریں۔',
    removedItems: 'کچھ آئٹمز ختم ہونے کی وجہ سے ہٹا دیے گئے:',
    orderNo: 'آرڈر', eta: 'اندازاً وقت', st_placed: 'آرڈر بھیج دیا', st_accepted: 'کچن نے قبول کیا',
    st_preparing: 'تیار ہو رہا ہے', st_ready: 'تیار ہے', st_served: 'پیش کر دیا', st_cancelled: 'منسوخ',
    almost: 'بس تھوڑی دیر…', enjoy: 'کھانے کا لطف اٹھائیں!',
    callWaiter: 'ویٹر بلائیں', askBill: 'بل منگوائیں', water: 'پانی', requested: 'درخواست بھیج دی ✓',
    alreadyRequested: 'درخواست پہلے سے بھیجی ہوئی ہے، کوئی آ رہا ہے۔', orderMore: 'مزید آرڈر کریں',
    rate: 'سب کیسا لگا؟', comment: 'مزید بتائیں (اختیاری)', send: 'بھیجیں', thanks: 'آپ کی رائے کا شکریہ!',
    reviewAsk: 'خوشی ہوئی! کیا آپ گوگل پر ریویو دیں گے؟', sorry: 'معذرت۔ مینیجر آج ہی اسے دیکھیں گے۔',
    myOrders: 'میرے آرڈر', allergens: 'شامل ہے', spicy: 'تیز', veg: 'سبزی', popular: 'مقبول', new: 'نیا',
    notConfigured: 'Supabase ابھی سیٹ نہیں۔ README دیکھیں۔',
    reason: 'وجہ', loading: 'لوڈ ہو رہا ہے…', all: 'سب',
    picks: 'شیف کی پسند', noMatch: 'کچھ نہیں ملا۔ کوئی اور نام لکھیں۔', yourOrder: 'آپ کا آرڈر',
  },
}

const Ctx = createContext(null)

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'en')
  useEffect(() => {
    localStorage.setItem('lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'
  }, [lang])
  const t = (k) => T[lang][k] ?? T.en[k] ?? k
  // pick the Urdu field if it exists, else English
  const pick = (obj, field) => (lang === 'ur' && obj?.[`${field}_ur`]) || obj?.[`${field}_en`] || ''
  return <Ctx.Provider value={{ lang, setLang, t, pick }}>{children}</Ctx.Provider>
}

export const useLang = () => useContext(Ctx)

export function LangSwitch() {
  const { lang, setLang } = useLang()
  return (
    <button className="chip" onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}>
      {lang === 'en' ? 'اردو' : 'English'}
    </button>
  )
}
