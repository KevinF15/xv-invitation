import * as THREE from "three";
import { waitForFonts } from "@shared/utils/fonts";
import { loadImage } from "@shared/utils/image-loader";
import { createFrontCoverTexture, createSilkRibbonTexture } from "./book-cover-texture";
import {
  createBlankPageTexture,
  createFullPageIllustrationTexture,
  createLeftPageBaseTexture,
  createLeftPageInkTexture,
  createRightPageDecorTexture,
  createRightPageFullTexture,
} from "./book-page-textures";
import {
  createMetallicPbrMaps,
  disposeMetallicPbrMaps,
  type MetallicPbrMaps,
} from "./pbr-map-generator";

export interface BookTextureUrls {
  closedCover: string;
  crest: string;
  innerCover: string;
  blankPage: string;
  spine: string;
  pageEdges: string;
  pageLeft: string;
  pageRight: string;
  illusRapunzel: string;
  illusAlice: string;
  illusKingdomRapunzel: string;
  illusKingdomAlice: string;
  coverTitle: string;
  coverNames: string;
  storyTitle: string;
  storyBody: string;
  parentsEyebrow: string;
  parentsFirst: string;
  parentsSecond: string;
  parentsConjunction: string;
  parentsNames: string;
  inviteEyebrow: string;
  twinFirst: string;
  twinSecond: string;
  inviteClosing: string;
}

export interface BookTextureBundle {
  frontCover: THREE.CanvasTexture;
  frontCoverPbr: MetallicPbrMaps;
  innerCover: THREE.Texture;
  innerCoverPbr: MetallicPbrMaps;
  spine: THREE.Texture;
  spinePbr: MetallicPbrMaps;
  pageEdges: THREE.Texture;
  blankPage: THREE.CanvasTexture;
  leftPageBase: THREE.CanvasTexture;
  leftPageInk: THREE.CanvasTexture;
  rightPageDecor: THREE.CanvasTexture;
  rightPageFull: THREE.CanvasTexture;
  illusRapunzelPage: THREE.CanvasTexture;
  illusAlicePage: THREE.CanvasTexture;
  illusKingdomRapunzelPage: THREE.CanvasTexture;
  illusKingdomAlicePage: THREE.CanvasTexture;
  ribbon: THREE.CanvasTexture;
  dispose: () => void;
}

function wrapImageAsTexture(img: HTMLImageElement, anisotropy: number): THREE.Texture {
  const texture = new THREE.Texture(img);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export async function loadBookTextureBundle(
  urls: BookTextureUrls,
  maxAnisotropy: number,
  onProgress?: (fraction: number) => void
): Promise<BookTextureBundle> {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  onProgress?.(0.08);
  let loadedCount = 0;
  const totalImages = 12;
  const trackLoad = (url: string) =>
    loadImage(url).then(async (img) => {
      await img.decode().catch(() => undefined);
      loadedCount += 1;
      onProgress?.(0.08 + (loadedCount / totalImages) * 0.7);
      return img;
    });

  const [
    closedCoverImg,
    crestImg,
    innerCoverImg,
    blankPageImg,
    spineImg,
    pageEdgesImg,
    pageLeftImg,
    pageRightImg,
    illusRapunzelImg,
    illusAliceImg,
    illusKingdomRapunzelImg,
    illusKingdomAliceImg,
  ] = await Promise.all([
    trackLoad(urls.closedCover),
    trackLoad(urls.crest),
    trackLoad(urls.innerCover),
    trackLoad(urls.blankPage),
    trackLoad(urls.spine),
    trackLoad(urls.pageEdges),
    trackLoad(urls.pageLeft),
    trackLoad(urls.pageRight),
    trackLoad(urls.illusRapunzel),
    trackLoad(urls.illusAlice),
    trackLoad(urls.illusKingdomRapunzel),
    trackLoad(urls.illusKingdomAlice),
    waitForFonts(1800),
  ]);

  onProgress?.(0.84);

  const { texture: frontCover, canvas: frontCoverCanvas } = createFrontCoverTexture(
    closedCoverImg,
    crestImg,
    urls.coverTitle,
    urls.coverNames,
    anisotropy
  );

  const frontCoverPbr = createMetallicPbrMaps(frontCoverCanvas, 512);
  const innerCover = wrapImageAsTexture(innerCoverImg, anisotropy);
  const innerCoverPbr = createMetallicPbrMaps(innerCoverImg, 512);
  const spine = wrapImageAsTexture(spineImg, anisotropy);
  const spinePbr = createMetallicPbrMaps(spineImg, 256);
  const pageEdges = wrapImageAsTexture(pageEdgesImg, anisotropy);
  const blankPage = createBlankPageTexture(blankPageImg, anisotropy);
  const leftPageBase = createLeftPageBaseTexture(pageLeftImg, anisotropy);
  const leftPageInk = createLeftPageInkTexture(urls.storyTitle, urls.storyBody, anisotropy);
  const rightPageDecor = createRightPageDecorTexture(pageRightImg, anisotropy);
  const rightPageFull = createRightPageFullTexture(
    pageRightImg,
    urls.parentsEyebrow,
    urls.parentsFirst,
    urls.parentsSecond,
    urls.parentsConjunction,
    urls.parentsNames,
    urls.inviteEyebrow,
    urls.twinFirst,
    urls.twinSecond,
    urls.inviteClosing,
    anisotropy
  );
  const illusRapunzelPage = createFullPageIllustrationTexture(
    illusRapunzelImg,
    "left",
    anisotropy
  );
  const illusKingdomRapunzelPage = createFullPageIllustrationTexture(
    illusKingdomRapunzelImg,
    "right",
    anisotropy
  );
  const illusAlicePage = createFullPageIllustrationTexture(
    illusAliceImg,
    "left",
    anisotropy
  );
  const illusKingdomAlicePage = createFullPageIllustrationTexture(
    illusKingdomAliceImg,
    "right",
    anisotropy
  );
  const ribbon = createSilkRibbonTexture(anisotropy);

  onProgress?.(0.96);

  return {
    frontCover,
    frontCoverPbr,
    innerCover,
    innerCoverPbr,
    spine,
    spinePbr,
    pageEdges,
    blankPage,
    leftPageBase,
    leftPageInk,
    rightPageDecor,
    rightPageFull,
    illusRapunzelPage,
    illusAlicePage,
    illusKingdomRapunzelPage,
    illusKingdomAlicePage,
    ribbon,
    dispose: () => {
      frontCover.dispose();
      disposeMetallicPbrMaps(frontCoverPbr);
      innerCover.dispose();
      disposeMetallicPbrMaps(innerCoverPbr);
      spine.dispose();
      disposeMetallicPbrMaps(spinePbr);
      pageEdges.dispose();
      blankPage.dispose();
      leftPageBase.dispose();
      leftPageInk.dispose();
      rightPageDecor.dispose();
      rightPageFull.dispose();
      illusRapunzelPage.dispose();
      illusAlicePage.dispose();
      illusKingdomRapunzelPage.dispose();
      illusKingdomAlicePage.dispose();
      ribbon.dispose();
    },
  };
}
