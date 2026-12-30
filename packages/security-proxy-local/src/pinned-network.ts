import type { Response } from 'undici'

/** An owned HTTP exchange; close releases the connection dispatcher. */
export interface PinnedResponse { readonly response: Response, close: () => Promise<void> }
