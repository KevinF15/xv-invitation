export interface BookBootState {
  progress: number;
  bookDone: boolean;
  is3D: boolean;
}

export interface Book3DController {
  open: () => Promise<void>;
  skipOpening: () => void;
  revealInk: () => Promise<void>;
  snapToReading: (progress: number) => void;
  isReady: () => boolean;
}

export interface NavigatorWithConnection extends Navigator {
  connection?: {
    saveData?: boolean;
  };
}

export interface DiscardableDocument extends Document {
  wasDiscarded?: boolean;
}

declare global {
  interface Window {
    __xvBook3D?: Book3DController;
    __xvBootState?: BookBootState;
    __xvBg3DReady?: boolean;
  }
}

export {};
