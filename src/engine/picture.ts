// Unpacking a large picture takes a phone longer than a frame may. Left to
// the upload, it is done there and then, and the frame waits for it. Here the
// browser does it beside the page's own work. No three.js in here: the
// homepage sends for its maps before that is there.

export type Picture = ImageBitmap | HTMLImageElement;
/** Upside down, as the graphics card wants it, and with its colours as they are. */
const TURNED: ImageBitmapOptions = {
  imageOrientation: 'flipY',
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
};
/** Whether this browser can turn a picture while it unpacks it. Some say they can, and do not. */
const turns = async () => {
  try {
    const dots = new ImageData(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 255]), 1, 2);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(await createImageBitmap(dots, TURNED), 0, 0);
    return ctx.getImageData(0, 0, 1, 2).data[4] > 200;
  } catch {
    return false;
  }
};
let turning: Promise<boolean> | undefined;
/** A picture, unpacked away from the page. */
export async function unpack(src: string): Promise<Picture> {
  if (await (turning ??= turns())) {
    const answer = await fetch(src);
    if (!answer.ok) throw new Error(`${src}: ${answer.status}`);
    return createImageBitmap(await answer.blob(), TURNED);
  }
  const picture = new Image();
  picture.src = src;
  await picture.decode();
  return picture;
}
