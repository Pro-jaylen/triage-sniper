import sharp from "sharp";

for (const size of [16, 32, 48, 128]) {
  await sharp("favicon.svg")
    .resize(size, size, { kernel: "nearest" })
    .png()
    .toFile(`icon${size}.png`);
}
