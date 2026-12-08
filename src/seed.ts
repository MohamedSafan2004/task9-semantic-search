import { prisma } from "./prisma";
import { createProduct } from "./services/productServices";

const products = [
  {
    name: "معطف صوف شتوي",
    price: 1200,
    stock: 15,
    description:
      "معطف صوف سميك ودافئ مناسب للطقس البارد في الشتاء، بطانة داخلية ناعمة وجيوب عميقة",
  },
  {
    name: "تيشيرت قطن صيفي",
    price: 250,
    stock: 50,
    description:
      "تيشيرت من القطن الخفيف مناسب للصيف الحار، قماش يسمح بتهوية الجسم",
  },
  {
    name: "حذاء جري رياضي",
    price: 900,
    stock: 30,
    description: "حذاء رياضي خفيف للجري يوفر راحة وامتصاص للصدمات",
  },
  {
    name: "بنطلون جينز أزرق",
    price: 600,
    stock: 40,
    description: "بنطلون جينز كلاسيك بقصة مستقيمة وخامة متينة",
  },
  {
    name: "شنطة ظهر للسفر",
    price: 700,
    stock: 25,
    description: "شنطة ظهر واسعة ومقاومة للماء مناسبة للسفر والرحلات",
  },
  {
    name: "قبعة صوف",
    price: 150,
    stock: 70,
    description: "قبعة صوف ناعمة تحمي الرأس والأذنين من البرد",
  },
  {
    name: "Insulated Winter Jacket",
    price: 1500,
    stock: 20,
    description:
      "Warm padded jacket with synthetic insulation for cold mountain trails and winter hiking",
  },
  {
    name: "Waterproof Hiking Boots",
    price: 1800,
    stock: 12,
    description:
      "Durable waterproof boots with grippy soles for rainy trails and rough terrain",
  },
  {
    name: "Light Cotton Summer T-shirt",
    price: 220,
    stock: 80,
    description: "Breathable lightweight t-shirt for hot weather",
  },
  {
    name: "Wool Scarf",
    price: 300,
    stock: 60,
    description: "Soft knitted scarf that keeps your neck warm in cold weather",
  },
  {
    name: "Leather Wallet",
    price: 400,
    stock: 45,
    description: "Slim genuine leather wallet with card slots",
  },
  {
    name: "Running Shorts",
    price: 280,
    stock: 55,
    description: "Lightweight quick-dry shorts for running and gym workouts",
  },
];

const main = async () => {
  // one by one: the model uses the CPU, so running in parallel is not faster
  for (const product of products) {
    await createProduct(
      product.name,
      product.price,
      product.stock,
      product.description,
    );
    console.log("created:", product.name);
  }
};

main()
  .catch((err) => console.error("seed failed:", err))
  .finally(() => prisma.$disconnect());
