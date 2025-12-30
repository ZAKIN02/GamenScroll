declare module 'matter-js' {
  export interface Body {
    id: number;
    label: string;
    position: { x: number; y: number };
    velocity: { x: number; y: number };
    bounds: {
      min: { x: number; y: number };
      max: { x: number; y: number };
    };
  }

  export interface Engine {
    world: World;
  }

  export interface World {
    gravity: { x: number; y: number };
    bodies: Body[];
  }

  export interface Collision {
    bodyA: Body;
    bodyB: Body;
  }

  export interface CollisionEvent {
    pairs: Collision[];
  }

  export const Engine: {
    create(options?: { enableSleeping?: boolean }): Engine;
    update(engine: Engine, delta: number): void;
  };

  export const World: {
    add(world: World, bodies: Body | Body[]): void;
    remove(world: World, body: Body): void;
  };

  export const Bodies: {
    rectangle(
      x: number,
      y: number,
      width: number,
      height: number,
      options?: { isStatic?: boolean; label?: string }
    ): Body;
    circle(
      x: number,
      y: number,
      radius: number,
      options?: { isStatic?: boolean; label?: string }
    ): Body;
  };

  export const Body: {
    setVelocity(body: Body, velocity: { x: number; y: number }): void;
    translate(body: Body, translation: { x: number; y: number }): void;
    setPosition(body: Body, position: { x: number; y: number }): void;
  };

  export const Events: {
    on(engine: Engine, eventName: string, callback: (event: CollisionEvent) => void): void;
    off(engine: Engine, eventName: string, callback: (event: CollisionEvent) => void): void;
  };
}
