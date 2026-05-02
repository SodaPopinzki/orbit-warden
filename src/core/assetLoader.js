// AssetLoader: centralizes future texture, geometry, and audio loading. Implemented in Prompt 3.
export class AssetLoader {
  constructor() {
    this.assets = new Map();
  }

  async load() {
    return this.assets;
  }

  get(key) {
    return this.assets.get(key);
  }
}
