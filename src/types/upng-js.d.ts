declare module "upng-js" {
  const UPNG: {
    /** cnum: 0 = lossless, otherwise the number of colours (with alpha). */
    encode(frames: ArrayBuffer[], width: number, height: number, cnum: number, delays?: number[]): ArrayBuffer;
    decode(buffer: ArrayBuffer): { width: number; height: number };
    toRGBA8(img: unknown): ArrayBuffer[];
  };
  export default UPNG;
}
