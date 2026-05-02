// Pool: lightweight object pool for projectiles, enemies, gems, and effects. Implemented in Prompt 4.
export class Pool {
  constructor(create) {
    this.create = create;
    this.items = [];
  }

  acquire() {
    return this.items.pop() ?? this.create();
  }

  release(item) {
    this.items.push(item);
  }
}
