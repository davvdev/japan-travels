declare module 'libheif-js/wasm-bundle' {
  type DisplayTarget = {
    data: Uint8ClampedArray;
    width: number;
    height: number;
  };

  type HeifImage = {
    get_width(): number;
    get_height(): number;
    display(
      target: DisplayTarget,
      callback: (result: DisplayTarget | null) => void,
    ): void;
  };

  const libheif: {
    HeifDecoder: new () => {
      decode(data: Uint8Array): HeifImage[];
    };
  };
  export = libheif;
}
