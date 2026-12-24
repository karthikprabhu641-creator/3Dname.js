import { RENDERER_CONFIG } from '../config';

type ResizeListener = () => void;

export class Sizes {
  width: number;
  height: number;
  pixelRatio: number;

  private readonly listeners = new Set<ResizeListener>();
  private readonly handleResizeBound: () => void;

  constructor() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, RENDERER_CONFIG.maxPixelRatio);

    this.handleResizeBound = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResizeBound, { passive: true });
  }

  onResize(listener: ResizeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private handleResize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, RENDERER_CONFIG.maxPixelRatio);

    for (const listener of this.listeners) {
      listener();
    }
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResizeBound);
    this.listeners.clear();
  }
}
