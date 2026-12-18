// Sample site content. Everything here is labelled "Sample" on the site and removed by
// Admin → "Remove sample content" before launch.

export const FAQS = [
  { category: 'Orders', question: 'How long does stitching take?', answer: 'Most outfits are ready in 2–4 weeks: about 10 days for a kurta set and 18 days for a sherwani, plus a few days for heavy embroidery. The design studio shows a ready date for your event.' },
  { category: 'Orders', question: 'Do I get a trial before delivery?', answer: 'Yes. Every outfit gets a trial at the shop (or by video if you live abroad). Any changes from the trial are made at no extra cost.' },
  { category: 'Measurements', question: 'How do I give my measurements?', answer: 'Enter them yourself with our step-by-step guide, pick a standard size, give your height and weight for an estimate, book a measurement visit, or courier us a garment that fits you well. Cutting starts only after your measurements are confirmed.' },
  { category: 'Payments', question: 'How much do I pay to start?', answer: 'Half of the total (at least ₹1,000) when you order. The rest is due when your outfit is ready, before pickup or dispatch.' },
  { category: 'Payments', question: 'Which payment methods do you accept?', answer: 'UPI, cards, net banking, wallets and EMI through Razorpay, plus international cards. You can also pay at the shop. All prices are in Indian rupees and include GST.' },
  { category: 'Changes', question: 'Can I change my design after ordering?', answer: 'Yes, until cutting starts. The price updates automatically. After cutting we can still add extras such as more embroidery.' },
  { category: 'Changes', question: 'What if it does not fit?', answer: 'Alterations are free for 15 days after delivery. Request one from your account or visit the shop.' },
  { category: 'Delivery', question: 'Do you ship abroad?', answer: 'Yes. We ship across India and abroad with tracking, and you can also collect from the shop.' },
  { category: 'Fabric', question: 'Can I bring my own fabric?', answer: 'Yes. Choose "I will bring my own fabric" in the design studio and you pay for stitching only.' },
  { category: 'Care', question: 'How do I care for embroidered outfits?', answer: 'Dry clean only. Store in a breathable cotton cover, away from damp and direct sunlight, and air it once a season.' },
]

export const BLOG_POSTS = [
  {
    slug: 'what-to-wear-for-your-sangeet',
    title: 'What to wear for your sangeet',
    excerpt: 'Lighter fabrics, brighter colours and room to dance: our guide to sangeet outfits.',
    body: `The sangeet is the most relaxed event of the wedding, so your outfit can be too.

## Choose fabrics that move

Raw silk, jacquard and chanderi keep you comfortable through a long evening of dancing. Save the heavy velvets for the reception.

## Play with colour

Teal, onion pink and pastel peach photograph beautifully under evening lights. A tone-on-tone embroidery keeps it elegant.

## Our picks

- An Indo-western with a dhoti for easy movement
- A kurta set with a Nehru jacket you can take off later
- A short sherwani in a pastel shade`,
  },
  {
    slug: 'sherwani-colours-for-a-winter-wedding',
    title: 'Choosing a sherwani colour for a winter wedding',
    excerpt: 'Deep emeralds, wines and midnight blues: rich colours for cool evenings.',
    body: `Winter weddings suit rich, deep colours and heavier fabrics.

## Colours that work

- **Emerald** with gold zardosi looks regal in candlelight
- **Burgundy and wine** pair well with an ivory safa
- **Midnight blue** with silver work feels modern

## Fabric

Velvet keeps you warm and catches the light. Brocade is a lighter alternative with plenty of texture.`,
  },
  {
    slug: 'how-to-measure-yourself',
    title: 'How to measure yourself for a made-to-measure kurta',
    excerpt: 'Five measurements, a tape and a friend: what you need to order from home.',
    body: `You can order from home with a few careful measurements.

## You will need

A soft measuring tape and someone to help.

## The key measurements

1. **Chest**: around the fullest part, under the arms
2. **Stomach**: around the navel
3. **Shoulder**: from one shoulder point to the other, across the back
4. **Sleeve**: from the shoulder point to the wrist bone
5. **Length**: from the top of the shoulder to where you want the kurta to end

Not sure? Choose a standard size and we adjust everything at your trial.`,
  },
]

export const REVIEWS = [
  { style: 'emerald-zardosi-sherwani', authorName: 'Arjun', rating: 5, title: 'Felt like a king', body: 'The zardosi was even better in person. The trial fixed the shoulders perfectly.' },
  { style: 'ivory-raw-silk-sherwani', authorName: 'Kabir', rating: 5, title: 'Exactly what I designed', body: 'The drawing in the studio matched the final sherwani. Delivered a week before the wedding.' },
  { style: 'royal-blue-jodhpuri', authorName: 'Rohan', rating: 4, title: 'Sharp Jodhpuri suit', body: 'Great fit and the breeches were comfortable all day. Took one alteration.' },
  { style: 'mint-chikankari-kurta', authorName: 'Imran', rating: 5, title: 'Perfect for Eid', body: 'Light, comfortable and the chikankari is lovely.' },
  { style: 'gold-brocade-nehru', authorName: 'Vikram', rating: 5, title: 'Lots of compliments', body: 'Wore it to my brother’s wedding. The brocade looked rich without being heavy.' },
  { style: 'champagne-shawl-tuxedo', authorName: 'Sameer', rating: 4, title: 'Elegant tuxedo', body: 'Good tailoring and fast updates on WhatsApp at every stage.' },
  { style: 'ivory-brocade-indo-western', authorName: 'Aditya', rating: 5, title: 'Stood out at the sangeet', body: 'The shawl lapel looked great in photos. Easy to order from abroad.' },
  { style: 'burgundy-velvet-sherwani', authorName: 'Faisal', rating: 5, title: 'Beautiful velvet', body: 'Rich colour and the dhoti was a great idea for the reception.' },
]

export const GALLERY = [
  { title: 'Emerald zardosi at a winter wedding', style: 'emerald-zardosi-sherwani' },
  { title: 'Ivory raw silk for the pheras', style: 'ivory-raw-silk-sherwani' },
  { title: 'Royal blue Jodhpuri for the baraat', style: 'royal-blue-jodhpuri' },
  { title: 'Mint chikankari at the haldi', style: 'mint-chikankari-kurta' },
  { title: 'Champagne tuxedo at the reception', style: 'champagne-shawl-tuxedo' },
  { title: 'Gold brocade Nehru jacket for the sangeet', style: 'gold-brocade-nehru' },
]

export const COUPONS = [
  { code: 'WELCOME5', kind: 'PERCENT' as const, value: 5, minOrder: 0, maxDiscount: 100000, firstOrderOnly: true },
  { code: 'FESTIVE1000', kind: 'FLAT' as const, value: 100000, minOrder: 2000000, firstOrderOnly: false },
]
