/* The part of React 19 this app uses, as the names `P` (hooks, elements) and `u` (JSX runtime) of the bundled vendor file.
   tools/typecheck_app.cjs lays this contract over src/vendor/01_react_dom.js. Zero runtime bytes.

   State keeps the type of its first value. A state or ref that starts with null says nothing about what it will hold:
   name it, `P.useRef(/** @type {HTMLCanvasElement | null} *\/ (null))`, otherwise it is `any`. */

export type StateUpdate<S> = S | ((previous: S) => S);
export type SetState<S> = (next: StateUpdate<S>) => void;
export interface Ref<T> {
  current: T;
}
export type Dependencies = readonly any[];
export type Cleanup = void | (() => void);

/** What a component returns. Opaque on purpose: nobody looks into it. */
export type ReactNode = any;

export interface Context<T> {
  Provider: any;
  Consumer: any;
  readonly __value?: T;
}

export declare class Component {
  constructor(props: any);
  props: any;
  state: any;
  setState(next: any, done?: () => void): void;
  forceUpdate(done?: () => void): void;
}

export interface ReactApi {
  /** Starts empty and is filled later: unknown until annotated. */
  useState(initial?: null): [any, SetState<any>];
  /** An empty list: unknown elements until annotated. */
  useState(initial: never[]): [any[], SetState<any[]>];
  useState<S>(initial: S | (() => S)): [S, SetState<S>];
  useRef(initial?: null): Ref<any>;
  useRef(initial: never[]): Ref<any[]>;
  useRef<T>(initial: T): Ref<T>;
  useMemo<T>(compute: () => T, dependencies: Dependencies): T;
  useCallback<F extends (...args: any[]) => any>(callback: F, dependencies: Dependencies): F;
  useReducer<S>(reducer: (state: S, action?: any) => S, initial: S): [S, (action?: any) => void];
  useEffect(effect: () => Cleanup, dependencies?: Dependencies): void;
  useLayoutEffect(effect: () => Cleanup, dependencies?: Dependencies): void;
  useSyncExternalStore<T>(
    subscribe: (listener: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T
  ): T;
  useImperativeHandle(ref: any, create: () => any, dependencies?: Dependencies): void;
  createContext<T>(initial: T): Context<T>;
  useContext<T>(context: Context<T>): T;
  useId(): string;
  /** `rest`: the children. */
  createElement: ElementFactory;
  cloneElement(element: any, props?: any, ...children: any[]): ReactNode;
  forwardRef(render: (props: any, ref: any) => ReactNode): any;
  lazy(load: () => Promise<any>): any;
  memo<C>(component: C, same?: (before: any, after: any) => boolean): C;
  Component: typeof Component;
  Fragment: any;
  Suspense: any;
  StrictMode: any;
  version: string;
}

/** An event as a handler sees it: `currentTarget` is the element that carries the handler, `target` the one that was hit. */
export type UiEvent<Native extends Event = Event, Element = HTMLElement, Target = any> = Omit<
  Native,
  'currentTarget' | 'target'
> & {
  readonly currentTarget: Element;
  readonly target: Target;
  readonly nativeEvent?: Native;
};
export type UiPointerEvent<Element = HTMLElement> = UiEvent<PointerEvent, Element>;
export type UiMouseEvent<Element = HTMLElement> = UiEvent<MouseEvent, Element>;
export type UiKeyboardEvent<Element = HTMLElement> = UiEvent<KeyboardEvent, Element>;
export type UiDragEvent<Element = HTMLElement> = UiEvent<Omit<DragEvent, 'dataTransfer'> & { readonly dataTransfer: DataTransfer }, Element>;
/** `change` and `input` come from the field itself. */
export type UiFieldEvent<Element = HTMLElement> = UiEvent<Event, Element, Element>;

/* The same events for handlers that serve both, elements of React and `addEventListener`. */

/** A place on the page with the keys held there; real events and hand-made ones both fit. */
export interface ClientPoint {
  clientX: number;
  clientY: number;
  button?: number;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}
/** Mouse or pointer event: nothing that only a pointer has is read. */
export type MouseInput = UiEvent<MouseEvent, any>;
export type PointerInput = UiEvent<PointerEvent, any>;
export type KeyInput = UiEvent<KeyboardEvent, any>;
export type WheelInput = UiEvent<WheelEvent, any>;
export type DragInput = UiDragEvent<any>;
export type FieldInput = UiEvent<Event, any>;
/** For one handler on several kinds of event: keys and buttons are there only when the event has them. */
export type AnyInput = FieldInput & Partial<Pick<KeyboardEvent & PointerEvent, 'key' | 'code' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey' | 'button' | 'buttons' | 'clientX' | 'clientY' | 'pointerId'>> & { getModifierState?(key: string): boolean; isTrusted?: boolean };

export type UiHandler<Occasion> = ((event: Occasion) => any) | null | false;

/** What an HTML or SVG element accepts. The handlers know their event and element; every other attribute passes through. */
export interface ElementProps<Element> {
  ref?: any;
  key?: any;
  style?: any;
  className?: any;
  children?: any;
  onClick?: UiHandler<UiMouseEvent<Element>>;
  onClickCapture?: UiHandler<UiMouseEvent<Element>>;
  onDoubleClick?: UiHandler<UiMouseEvent<Element>>;
  onContextMenu?: UiHandler<UiMouseEvent<Element>>;
  onMouseDown?: UiHandler<UiMouseEvent<Element>>;
  onMouseUp?: UiHandler<UiMouseEvent<Element>>;
  onMouseMove?: UiHandler<UiMouseEvent<Element>>;
  onMouseEnter?: UiHandler<UiMouseEvent<Element>>;
  onMouseLeave?: UiHandler<UiMouseEvent<Element>>;
  onPointerDown?: UiHandler<UiPointerEvent<Element>>;
  onPointerDownCapture?: UiHandler<UiPointerEvent<Element>>;
  onPointerMove?: UiHandler<UiPointerEvent<Element>>;
  onPointerUp?: UiHandler<UiPointerEvent<Element>>;
  onPointerUpCapture?: UiHandler<UiPointerEvent<Element>>;
  onPointerCancel?: UiHandler<UiPointerEvent<Element>>;
  onPointerEnter?: UiHandler<UiPointerEvent<Element>>;
  onPointerLeave?: UiHandler<UiPointerEvent<Element>>;
  onPointerOver?: UiHandler<UiPointerEvent<Element>>;
  onPointerOut?: UiHandler<UiPointerEvent<Element>>;
  onLostPointerCapture?: UiHandler<UiPointerEvent<Element>>;
  onKeyDown?: UiHandler<UiKeyboardEvent<Element>>;
  onKeyDownCapture?: UiHandler<UiKeyboardEvent<Element>>;
  onKeyUp?: UiHandler<UiKeyboardEvent<Element>>;
  onWheel?: UiHandler<UiEvent<WheelEvent, Element>>;
  onTouchStart?: UiHandler<UiEvent<TouchEvent, Element>>;
  onTouchMove?: UiHandler<UiEvent<TouchEvent, Element>>;
  onTouchEnd?: UiHandler<UiEvent<TouchEvent, Element>>;
  onDragStart?: UiHandler<UiDragEvent<Element>>;
  onDragEnter?: UiHandler<UiDragEvent<Element>>;
  onDragOver?: UiHandler<UiDragEvent<Element>>;
  onDragLeave?: UiHandler<UiDragEvent<Element>>;
  onDragEnd?: UiHandler<UiDragEvent<Element>>;
  onDrop?: UiHandler<UiDragEvent<Element>>;
  onChange?: UiHandler<UiFieldEvent<Element>>;
  onInput?: UiHandler<UiFieldEvent<Element>>;
  onFocus?: UiHandler<UiEvent<FocusEvent, Element>>;
  onBlur?: UiHandler<UiEvent<FocusEvent, Element>>;
  onScroll?: UiHandler<UiEvent<Event, Element>>;
  onSubmit?: UiHandler<UiEvent<SubmitEvent, Element>>;
  onToggle?: UiHandler<UiEvent<Event, Element>>;
  [attribute: string]: any;
}

export interface ElementFactory {
  <Tag extends keyof HTMLElementTagNameMap>(
    type: Tag,
    props?: ElementProps<HTMLElementTagNameMap[Tag]> | null,
    ...rest: any[]
  ): ReactNode;
  <Tag extends keyof SVGElementTagNameMap>(
    type: Tag,
    props?: ElementProps<SVGElementTagNameMap[Tag]> | null,
    ...rest: any[]
  ): ReactNode;
  /** A component of the app. */
  (type: any, props?: any, ...rest: any[]): ReactNode;
}

/** `rest`: the key. */
export interface JsxRuntime {
  Fragment: any;
  jsx: ElementFactory;
  jsxs: ElementFactory;
}
