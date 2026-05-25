import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole } from '@prisma/client';
import { config } from 'dotenv';

config();

const prisma = new PrismaClient();

type SeedCategory = {
  name: string;
  slug: string;
};

type ProductBlueprint = {
  name: string;
  category: string;
  gender: 'men' | 'women' | 'unisex';
  basePrice: number;
  comparePrice: number;
  stock: number;
  description: string;
  images: string[];
  colors: string[];
  sizes: string[];
};

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function createBlueprints(): ProductBlueprint[] {
  return [
    {
      name: 'Áo thun cổ tròn Cotton Air',
      category: 'Áo thun',
      gender: 'unisex',
      basePrice: 219000,
      comparePrice: 279000,
      stock: 160,
      description: 'Áo thun cotton thoáng khí, co giãn nhẹ, phù hợp mặc hằng ngày.',
      images: [
        'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=1200&auto=format&fit=crop',
      ],
      colors: ['Đen', 'Trắng', 'Xanh navy'],
      sizes: ['S', 'M', 'L', 'XL'],
    },
    {
      name: 'Áo sơ mi Oxford Everyday',
      category: 'Áo sơ mi',
      gender: 'men',
      basePrice: 349000,
      comparePrice: 429000,
      stock: 120,
      description: 'Sơ mi Oxford đứng dáng, ít nhăn, phù hợp đi làm và đi chơi.',
      images: [
        'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=1200&auto=format&fit=crop',
      ],
      colors: ['Trắng', 'Xanh da trời', 'Xám nhạt'],
      sizes: ['S', 'M', 'L', 'XL'],
    },
    {
      name: 'Quần jeans Slim Flex',
      category: 'Quần jeans',
      gender: 'unisex',
      basePrice: 499000,
      comparePrice: 599000,
      stock: 140,
      description: 'Jeans co giãn nhẹ, ôm vừa vặn, tôn dáng mà vẫn thoải mái.',
      images: [
        'https://images.unsplash.com/photo-1542272604-787c3835535d?w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=1200&auto=format&fit=crop',
      ],
      colors: ['Xanh đậm', 'Xanh nhạt', 'Đen'],
      sizes: ['28', '30', '32', '34'],
    },
    {
      name: 'Quần tây Classic Fit',
      category: 'Quần tây',
      gender: 'men',
      basePrice: 459000,
      comparePrice: 549000,
      stock: 110,
      description: 'Quần tây phom đứng, chất liệu mềm rũ, dễ phối cùng sơ mi hoặc polo.',
      images: [
        'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617952236317-6e76f89f72d1?w=1200&auto=format&fit=crop',
      ],
      colors: ['Đen', 'Xám than', 'Nâu cà phê'],
      sizes: ['29', '30', '31', '32'],
    },
    {
      name: 'Áo khoác bomber Streetline',
      category: 'Áo khoác',
      gender: 'unisex',
      basePrice: 799000,
      comparePrice: 899000,
      stock: 85,
      description: 'Bomber nhẹ, chắn gió tốt, phù hợp phong cách đường phố hiện đại.',
      images: [
        'https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=1200&auto=format&fit=crop',
      ],
      colors: ['Đen', 'Xanh rêu', 'Be'],
      sizes: ['M', 'L', 'XL', 'XXL'],
    },
    {
      name: 'Váy midi Minimal Muse',
      category: 'Váy đầm',
      gender: 'women',
      basePrice: 559000,
      comparePrice: 659000,
      stock: 95,
      description: 'Váy midi rũ mềm, đường cắt tinh gọn, thanh lịch cho mọi dịp.',
      images: [
        'https://images.unsplash.com/photo-1495385794356-15371f348c31?w=1200&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=1200&auto=format&fit=crop',
      ],
      colors: ['Trắng kem', 'Hồng phấn', 'Đen'],
      sizes: ['S', 'M', 'L', 'XL'],
    },
  ];
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@crazybone.vn';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@123456';
  const adminName = process.env.ADMIN_FULL_NAME ?? 'Crazybone Admin';

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: adminName,
      role: UserRole.admin,
      passwordHash,
      emailVerified: true,
    },
    create: {
      fullName: adminName,
      email: adminEmail,
      passwordHash,
      role: UserRole.admin,
      emailVerified: true,
      gender: 'undisclosed',
    },
  });

  await prisma.product.updateMany({
    where: { category: 'tops' },
    data: { category: 'Áo thun' },
  });
  await prisma.product.updateMany({
    where: { category: 'bottoms' },
    data: { category: 'Quần jeans' },
  });
  await prisma.product.updateMany({
    where: { category: 'outerwear' },
    data: { category: 'Áo khoác' },
  });
  await prisma.product.updateMany({
    where: { category: 'dresses' },
    data: { category: 'Váy đầm' },
  });

  await prisma.product.updateMany({
    where: { slug: 'ao-thun-basic-crazybone' },
    data: {
      name: 'Áo thun Basic Crazybone',
      description: 'Áo thun cotton form regular, dễ phối đồ mỗi ngày.',
    },
  });
  await prisma.product.updateMany({
    where: { slug: 'quan-jeans-slim-urban' },
    data: {
      name: 'Quần jeans Slim Urban',
      description: 'Quần jeans slim fit chất denim mềm, tôn dáng.',
    },
  });
  await prisma.product.updateMany({
    where: { slug: 'jacket-bomber-streetline' },
    data: {
      name: 'Áo khoác bomber Streetline',
      description: 'Bomber nhẹ, chống gió tốt, phù hợp đi phố và đi làm.',
    },
  });
  await prisma.product.updateMany({
    where: { slug: 'vay-midi-minimal' },
    data: {
      name: 'Váy midi Minimal',
      description: 'Váy midi chất liệu mềm, phong cách tối giản hiện đại.',
    },
  });

  const categories: SeedCategory[] = [
    { name: 'Áo thun', slug: 'ao-thun' },
    { name: 'Áo sơ mi', slug: 'ao-so-mi' },
    { name: 'Quần jeans', slug: 'quan-jeans' },
    { name: 'Quần tây', slug: 'quan-tay' },
    { name: 'Áo khoác', slug: 'ao-khoac' },
    { name: 'Váy đầm', slug: 'vay-dam' },
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, isActive: true },
      create: { name: category.name, slug: category.slug, isActive: true },
    });
  }

  await prisma.shippingFeeConfig.upsert({
    where: { id: 1n },
    update: {},
    create: {
      id: 1n,
      flatFee: 30000,
      freeShippingThreshold: 500000,
      codExtraFee: 0,
      isActive: true,
      note: 'Cau hinh phi van chuyen mac dinh',
    },
  });

  const blueprints = createBlueprints();
  const dbProducts = [];

  for (const blueprint of blueprints) {
    for (let i = 1; i <= 10; i++) {
      const productName = `${blueprint.name} ${i.toString().padStart(2, '0')}`;
      const productSlug = slugify(`san-pham-${blueprint.category}-${i}-${productName}`);
      const price = blueprint.basePrice + i * 5000;
      const comparePrice = blueprint.comparePrice + i * 5000;

      const images = blueprint.images.map((url, idx) => ({
        url,
        isDefault: idx === 0,
        sortOrder: idx + 1,
      }));

      const variants = blueprint.colors.flatMap((color, colorIdx) =>
        blueprint.sizes.map((size, sizeIdx) => ({
          sku: `${slugify(blueprint.category).toUpperCase()}-${i.toString().padStart(2, '0')}-${colorIdx + 1}-${size}`,
          attributes: {
            'Màu sắc': color,
            'Kích cỡ': size,
          },
          comparePrice: comparePrice + sizeIdx * 10000,
          price: price + sizeIdx * 10000,
          stock: Math.max(8, Math.floor(blueprint.stock / (blueprint.colors.length * blueprint.sizes.length)) + sizeIdx),
          isDefault: colorIdx === 0 && sizeIdx === 0,
        })),
      );

      const totalVariantStock = variants.reduce((sum, variant) => sum + variant.stock, 0);

      const product = await prisma.product.upsert({
        where: { slug: productSlug },
        update: {
          name: productName,
          description: `${blueprint.description} Mã mẫu ${i.toString().padStart(2, '0')}.`,
          category: blueprint.category,
          gender: blueprint.gender,
          price,
          comparePrice,
          stock: totalVariantStock,
          imageUrl: images[0]?.url,
          isActive: true,
          images: { deleteMany: {}, create: images },
          variants: { deleteMany: {}, create: variants },
        },
        create: {
          name: productName,
          slug: productSlug,
          description: `${blueprint.description} Mã mẫu ${i.toString().padStart(2, '0')}.`,
          category: blueprint.category,
          gender: blueprint.gender,
          price,
          comparePrice,
          stock: totalVariantStock,
          imageUrl: images[0]?.url,
          isActive: true,
          images: { create: images },
          variants: { create: variants },
        },
      });

      dbProducts.push(product);
    }
  }

  const productsWithVariants = await prisma.product.findMany({
    include: {
      variants: {
        orderBy: { id: 'asc' },
      },
    },
  });

  for (const product of productsWithVariants) {
    if (product.variants.length === 0) {
      continue;
    }

    const defaultVariants = product.variants.filter((variant) => variant.isDefault);

    if (defaultVariants.length === 1) {
      continue;
    }

    const defaultId = (defaultVariants[0] ?? product.variants[0]).id;

    await prisma.productVariant.updateMany({
      where: { productId: product.id },
      data: { isDefault: false },
    });

    await prisma.productVariant.update({
      where: { id: defaultId },
      data: { isDefault: true },
    });
  }

  const firstProduct = dbProducts[0];
  if (firstProduct) {
    const existingRatings = await prisma.productRating.count({ where: { productId: firstProduct.id } });
    if (existingRatings === 0) {
      await prisma.productRating.create({
        data: {
          productId: firstProduct.id,
          userId: adminUser.id,
          rating: 5,
          comment: 'Form đẹp, chất vải mịn, màu sắc đúng như hình. Shop đóng gói rất kỹ.',
          images: {
            create: [{ url: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1200&auto=format&fit=crop' }],
          },
        },
      });
    }
  }

  console.log('Seed completed. Danh mục tiếng Việt và 60 sản phẩm thời trang đã sẵn sàng.');
  console.log(`Admin email: ${adminEmail}`);
  console.log(`Admin password: ${adminPassword}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
