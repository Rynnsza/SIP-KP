// Ambient type declarations untuk editor/TypeScript pada Supabase Edge Functions (Deno runtime).
// Saat dideploy ke Supabase, runtime Deno tetap menggunakan impor URL asli.

declare namespace Deno {
  interface Env {
    get(key: string): string | undefined;
  }
  const env: Env;
}

declare module 'https://deno.land/std@0.177.0/http/server.ts' {
  export function serve(
    handler: (req: Request) => Response | Promise<Response>,
  ): void;
}

declare module 'https://esm.sh/@supabase/supabase-js@2' {
  interface SupabaseAuthUser {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  }

  interface SupabaseAuthResponse {
    data: { user: SupabaseAuthUser | null };
    error: { message: string } | null;
  }

  interface SupabaseQueryResult<T = Record<string, unknown>> {
    data: T;
    error: { message: string } | null;
  }

  // Minimal chainable query builder type untuk Edge Functions
  interface SupabaseQueryBuilder {
    select(columns?: string): SupabaseQueryBuilder;
    insert(values: Record<string, unknown> | Record<string, unknown>[]): SupabaseQueryBuilder;
    update(values: Record<string, unknown>): SupabaseQueryBuilder;
    delete(): SupabaseQueryBuilder;
    eq(column: string, value: unknown): SupabaseQueryBuilder;
    order(column: string, options?: { ascending?: boolean }): SupabaseQueryBuilder;
    single<T = Record<string, unknown>>(): Promise<SupabaseQueryResult<T | null>>;
    then<TResult1 = SupabaseQueryResult<Record<string, unknown>[]>, TResult2 = never>(
      onfulfilled?: ((value: SupabaseQueryResult<Record<string, unknown>[]>) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2>;
  }

  interface SupabaseClient {
    auth: {
      getUser(): Promise<SupabaseAuthResponse>;
      admin: {
        createUser(params: {
          email: string;
          password: string;
          email_confirm?: boolean;
          user_metadata?: Record<string, unknown>;
        }): Promise<SupabaseAuthResponse>;
        deleteUser(id: string): Promise<{ error: { message: string } | null }>;
      };
    };
    from(table: string): SupabaseQueryBuilder;
  }

  export function createClient(
    supabaseUrl: string,
    supabaseKey: string,
    options?: { global?: { headers?: Record<string, string> } },
  ): SupabaseClient;
}
