import { authHeaders, websocketURL, type HostConfig } from './host';

type RpcFrame = {
  jsonrpc?: string;
  id?: number | string;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code?: number; message?: string };
};

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export type GatewayEventListener = (params: Record<string, unknown>) => void;

export class HermesGateway {
  private socket: WebSocket | null = null;
  private nextID = 1;
  private pending = new Map<number, Pending>();
  private listeners = new Set<GatewayEventListener>();
  private readyPromise: Promise<void> | null = null;
  private readyResolve: (() => void) | null = null;
  private readyReject: ((error: Error) => void) | null = null;

  constructor(private readonly host: HostConfig) {}

  connect(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = this.open().catch((error: Error) => {
      this.readyPromise = null;
      this.teardown(error);
      throw error;
    });
    return this.readyPromise;
  }

  private async open(): Promise<void> {
    const ticket = await this.mintTicket('gateway');
    const url = `${websocketURL(this.host.baseURL)}/api/ws?ticket=${encodeURIComponent(ticket)}`;
    const socket = new WebSocket(url);
    this.socket = socket;

    const ready = new Promise<void>((resolve, reject) => {
      this.readyResolve = resolve;
      this.readyReject = reject;
    });

    socket.onmessage = (event) => this.receive(String(event.data));
    socket.onerror = () => this.readyReject?.(new Error('gateway socket failed'));
    socket.onclose = () => this.teardown(new Error('gateway socket closed'));

    await ready;
  }

  call<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('gateway not connected'));
    }
    const id = this.nextID++;
    const frame = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} timed out`));
      }, 30_000);
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });
      socket.send(frame);
    });
  }

  subscribe(listener: GatewayEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close(): void {
    this.socket?.close();
    this.socket = null;
    this.readyPromise = null;
  }

  private receive(raw: string): void {
    let frame: RpcFrame;
    try {
      frame = JSON.parse(raw) as RpcFrame;
    } catch {
      return;
    }

    if (frame.method === 'event') {
      const params = frame.params ?? {};
      if (params.type === 'gateway.ready') {
        this.readyResolve?.();
        this.readyResolve = null;
        this.readyReject = null;
        return;
      }
      this.listeners.forEach((listener) => listener(params));
      return;
    }

    if (typeof frame.id === 'number') {
      const entry = this.pending.get(frame.id);
      if (!entry) return;
      this.pending.delete(frame.id);
      clearTimeout(entry.timer);
      if (frame.error) {
        entry.reject(new Error(frame.error.message ?? 'gateway error'));
      } else {
        entry.resolve(frame.result);
      }
    }
  }

  private teardown(error: Error): void {
    this.readyReject?.(error);
    this.readyResolve = null;
    this.readyReject = null;
    this.readyPromise = null;
    this.socket = null;
    this.pending.forEach((entry) => {
      clearTimeout(entry.timer);
      entry.reject(error);
    });
    this.pending.clear();
  }

  private async mintTicket(socketName: string): Promise<string> {
    const params = [`socket=${encodeURIComponent(socketName)}`];
    if (this.host.profile) params.push(`profile=${encodeURIComponent(this.host.profile)}`);
    const query = params.join('&');
    const response = await fetch(`${this.host.baseURL}/api/webapp/socket-ticket?${query}`, {
      method: 'POST',
      headers: authHeaders(this.host),
    });
    if (!response.ok) throw new Error(`socket ticket ${response.status}`);
    const body = (await response.json()) as { ticket?: string };
    if (!body.ticket) throw new Error('socket ticket missing');
    return body.ticket;
  }
}
