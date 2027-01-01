/* tslint:disable */
/* eslint-disable */

export function encode(frames: Uint8Array | number[], num_of_frames: number, width: number, height: number, fps?: number | null, frame_durations?: Uint32Array | number[] | null, quality?: number | null, repeat?: number | null, resize_width?: number | null, resize_height?: number | null): Uint8Array;

export function initThreadPool(num_threads: number): Promise<any>;

export class wbg_rayon_PoolBuilder {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    build(): void;
    numThreads(): number;
    receiver(): number;
}

export function wbg_rayon_start_worker(receiver: number): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly __wbg_wbg_rayon_poolbuilder_free: (a: number, b: number) => void;
    readonly gifski_add_fixed_color: (a: number, b: number, c: number, d: number) => number;
    readonly gifski_add_frame_argb: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => number;
    readonly gifski_add_frame_rgb: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => number;
    readonly gifski_add_frame_rgba: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly gifski_add_frame_rgba_stride: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => number;
    readonly gifski_finish: (a: number) => number;
    readonly gifski_new: (a: number) => number;
    readonly gifski_set_error_message_callback: (a: number, b: number, c: number) => number;
    readonly gifski_set_extra_effort: (a: number, b: number) => number;
    readonly gifski_set_file_output: (a: number, b: number) => number;
    readonly gifski_set_lossy_quality: (a: number, b: number) => number;
    readonly gifski_set_motion_quality: (a: number, b: number) => number;
    readonly gifski_set_progress_callback: (a: number, b: number, c: number) => number;
    readonly gifski_set_write_callback: (a: number, b: number, c: number) => number;
    readonly encode: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => [number, number];
    readonly initThreadPool: (a: number) => any;
    readonly wbg_rayon_poolbuilder_build: (a: number) => void;
    readonly wbg_rayon_poolbuilder_numThreads: (a: number) => number;
    readonly wbg_rayon_poolbuilder_receiver: (a: number) => number;
    readonly wbg_rayon_start_worker: (a: number) => void;
    readonly memory: WebAssembly.Memory;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_thread_destroy: (a?: number, b?: number, c?: number) => void;
    readonly __wbindgen_start: (a: number) => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput, memory?: WebAssembly.Memory, thread_stack_size?: number }} module - Passing `SyncInitInput` directly is deprecated.
 * @param {WebAssembly.Memory} memory - Deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput, memory?: WebAssembly.Memory, thread_stack_size?: number } | SyncInitInput, memory?: WebAssembly.Memory): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput>, memory?: WebAssembly.Memory, thread_stack_size?: number }} module_or_path - Passing `InitInput` directly is deprecated.
 * @param {WebAssembly.Memory} memory - Deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput>, memory?: WebAssembly.Memory, thread_stack_size?: number } | InitInput | Promise<InitInput>, memory?: WebAssembly.Memory): Promise<InitOutput>;
