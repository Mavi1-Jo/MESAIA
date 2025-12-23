/**
 * Seed script para datos de prueba de seguridad
 * Ejecutar UNA VEZ para crear usuarios y restaurante de prueba
 * 
 * Uso:
 *   npx tsx supabase/seed-security.ts
 * 
 * Requisitos:
 *   - Variables de entorno configuradas (.env.local)
 *   - NEXT_PUBLIC_SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Error: NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY deben estar configurados');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// IDs fijos para tests (UUIDs de prueba)
const TEST_RESTAURANT_ID = process.env.TEST_RESTAURANT_ID || '00000000-0000-0000-0000-000000000001';
const TEST_USERS = {
  owner: {
    email: process.env.TEST_OWNER_EMAIL || 'test-owner@mesaia.test',
    password: process.env.TEST_OWNER_PASSWORD || 'TestPassword123!',
  },
  manager: {
    email: process.env.TEST_MANAGER_EMAIL || 'test-manager@mesaia.test',
    password: process.env.TEST_MANAGER_PASSWORD || 'TestPassword123!',
  },
  staff: {
    email: process.env.TEST_STAFF_EMAIL || 'test-staff@mesaia.test',
    password: process.env.TEST_STAFF_PASSWORD || 'TestPassword123!',
  },
};

async function seedSecurityData() {
  console.log('🌱 Iniciando seed de datos de seguridad...\n');

  try {
    // 1. Crear restaurante de prueba
    console.log('1. Creando restaurante de prueba...');
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .upsert(
        {
          id: TEST_RESTAURANT_ID,
          name: 'Restaurante de Prueba - Security Tests',
          slug: 'test-security',
          is_active: true,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (restaurantError) {
      console.error('❌ Error creando restaurante:', restaurantError);
      throw restaurantError;
    }
    console.log('✅ Restaurante creado:', restaurant.id);

    // 2. Crear usuarios en Auth
    console.log('\n2. Creando usuarios en Auth...');
    const userIds: Record<string, string> = {};

    for (const [role, userData] of Object.entries(TEST_USERS)) {
      // Intentar crear usuario (puede fallar si ya existe)
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: userData.email,
        password: userData.password,
        email_confirm: true, // Confirmar email automáticamente
      });

      if (authError && !authError.message.includes('already registered')) {
        // Si el error no es "ya existe", intentar obtener el usuario existente
        const { data: existingUser } = await supabase.auth.admin.listUsers();
        const user = existingUser?.users.find((u) => u.email === userData.email);
        if (user) {
          userIds[role] = user.id;
          console.log(`✅ Usuario ${role} ya existe: ${userData.email}`);
        } else {
          console.error(`❌ Error creando usuario ${role}:`, authError);
          throw authError;
        }
      } else if (authData?.user) {
        userIds[role] = authData.user.id;
        console.log(`✅ Usuario ${role} creado: ${userData.email} (${authData.user.id})`);
      }
    }

    // 3. Crear relaciones en restaurant_users
    console.log('\n3. Creando relaciones en restaurant_users...');
    const restaurantUsers = [
      {
        restaurant_id: TEST_RESTAURANT_ID,
        user_email: TEST_USERS.owner.email,
        role: 'owner',
      },
      {
        restaurant_id: TEST_RESTAURANT_ID,
        user_email: TEST_USERS.manager.email,
        role: 'manager',
      },
      {
        restaurant_id: TEST_RESTAURANT_ID,
        user_email: TEST_USERS.staff.email,
        role: 'staff',
      },
    ];

    for (const ru of restaurantUsers) {
      const { error: ruError } = await supabase
        .from('restaurant_users')
        .upsert(ru, { onConflict: 'restaurant_id,user_email' });

      if (ruError) {
        console.error(`❌ Error creando relación ${ru.user_email}:`, ruError);
        throw ruError;
      }
      console.log(`✅ Relación creada: ${ru.user_email} → ${ru.role}`);
    }

    // 4. Crear datos mínimos para que los tests funcionen
    console.log('\n4. Creando datos mínimos (mesero_state, assignments_config)...');
    
    // assignments_config
    const { error: configError } = await supabase
      .from('assignments_config')
      .upsert(
        {
          restaurant_id: TEST_RESTAURANT_ID,
          max_tables_per_waiter: 8,
          max_customers_per_waiter: 40,
          critical_load_threshold: 0.85,
          warning_load_threshold: 0.7,
        },
        { onConflict: 'restaurant_id' }
      );

    if (configError && !configError.message.includes('duplicate')) {
      console.warn('⚠️  Warning creando config:', configError.message);
    } else {
      console.log('✅ Config creada');
    }

    // mesero_state (al menos uno para que los tests funcionen)
    const { error: meseroError } = await supabase
      .from('mesero_state')
      .upsert(
        {
          restaurant_id: TEST_RESTAURANT_ID,
          waiter_id: 'waiter-test-1',
          waiter_name: 'Mesero de Prueba',
          current_tables: 0,
          current_customers: 0,
          avg_service_time_minutes: 15,
          zone: 'sala',
          last_update: new Date().toISOString(),
        },
        { onConflict: 'waiter_id,restaurant_id' }
      );

    if (meseroError && !meseroError.message.includes('duplicate')) {
      console.warn('⚠️  Warning creando mesero_state:', meseroError.message);
    } else {
      console.log('✅ Mesero de prueba creado');
    }

    console.log('\n✅ Seed completado exitosamente!\n');
    console.log('📋 Resumen:');
    console.log(`   Restaurante ID: ${TEST_RESTAURANT_ID}`);
    console.log(`   Owner: ${TEST_USERS.owner.email}`);
    console.log(`   Manager: ${TEST_USERS.manager.email}`);
    console.log(`   Staff: ${TEST_USERS.staff.email}`);
    console.log('\n💡 Agrega estas variables a .env.test o .env.local:');
    console.log(`   TEST_RESTAURANT_ID=${TEST_RESTAURANT_ID}`);
    console.log(`   TEST_OWNER_EMAIL=${TEST_USERS.owner.email}`);
    console.log(`   TEST_OWNER_PASSWORD=${TEST_USERS.owner.password}`);
    console.log(`   TEST_MANAGER_EMAIL=${TEST_USERS.manager.email}`);
    console.log(`   TEST_MANAGER_PASSWORD=${TEST_USERS.manager.password}`);
    console.log(`   TEST_STAFF_EMAIL=${TEST_USERS.staff.email}`);
    console.log(`   TEST_STAFF_PASSWORD=${TEST_USERS.staff.password}`);
  } catch (error: any) {
    console.error('\n❌ Error en seed:', error);
    process.exit(1);
  }
}

// Ejecutar si se llama directamente
if (require.main === module) {
  seedSecurityData();
}

export { seedSecurityData };



