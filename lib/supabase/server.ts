import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

// Test harness: Solo activo si TEST_MODE=1
const TEST_MODE = process.env.TEST_MODE === "1";

export async function createSupabaseServerClient() {
  // Test harness: Si TEST_MODE está activo, devolver cliente mock
  if (TEST_MODE) {
    return createMockSupabaseClient();
  }

  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  if (!url || !anon) {
    throw new Error(
      "Supabase env missing: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY"
    );
  }

  return createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Ignore if cookies cannot be set in this context
        }
      },
    },
  });
}

/**
 * Mock Supabase client para tests
 * Solo se usa cuando TEST_MODE=1
 */
function createMockSupabaseClient() {
  const testUserEmail = process.env.TEST_USER_EMAIL;
  const testUserId = process.env.TEST_USER_ID || "test-user-id";
  const testRestaurantRole = process.env.TEST_RESTAURANT_ROLE || "staff";
  const testRestaurantId = process.env.TEST_RESTAURANT_ID || "test-restaurant-id";

  // Si no hay TEST_USER_EMAIL, simular usuario no autenticado
  const hasUser = !!testUserEmail;

  return {
    auth: {
      getUser: async () => {
        if (!hasUser) {
          return { data: { user: null }, error: null };
        }
        return {
          data: {
            user: {
              id: testUserId,
              email: testUserEmail,
            },
          },
          error: null,
        };
      },
    },
    from: (table: string) => {
      if (table === "restaurant_users") {
        return {
          select: (columns: string) => ({
            eq: (column: string, value: string) => ({
              eq: (column2: string, value2: string) => ({
                maybeSingle: async () => {
                  if (!hasUser) {
                    return { data: null, error: null };
                  }
                  // Simular que el usuario tiene acceso al restaurante
                  // El orden de los eq puede variar: restaurant_id primero o user_email primero
                  const isRestaurantMatch = (column === "restaurant_id" && value === testRestaurantId) ||
                                          (column2 === "restaurant_id" && value2 === testRestaurantId);
                  const isEmailMatch = (column === "user_email" && value === testUserEmail) ||
                                     (column2 === "user_email" && value2 === testUserEmail);
                  
                  if (isRestaurantMatch && isEmailMatch) {
                    return {
                      data: {
                        role: testRestaurantRole,
                        restaurant_id: testRestaurantId,
                      },
                      error: null,
                    };
                  }
                  return { data: null, error: null };
                },
              }),
            }),
          }),
        };
      }
      // Para otras tablas, devolver un mock básico
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
            single: async () => ({ data: null, error: null }),
          }),
          single: async () => ({ data: null, error: null }),
        }),
        insert: () => ({
          select: () => ({
            single: async () => ({ data: { id: "test-id" }, error: null }),
          }),
        }),
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: async () => ({ data: [{ id: "test-id" }], error: null }),
            }),
          }),
        }),
      };
    },
  } as any;
}
