/**
 * Mock completo del cliente de Supabase para pruebas
 * Simula todas las operaciones de base de datos
 */

// Mock de datos en memoria
const mockData: Record<string, any[]> = {
  restaurants: [],
  mesas: [],
  productos: [],
  menu_items: [],
  menu_categories: [],
  pedidos: [],
  pedido_items: [],
  order_items: [],
  mesa_tokens: [],
  reservas: [],
  pagos: [],
  eventos_riesgo: [],
};

// Helper para resetear datos
export function resetMockData() {
  Object.keys(mockData).forEach((key) => {
    mockData[key] = [];
  });
}

// Helper para inicializar datos de prueba
export function seedMockData(table: string, data: any[]) {
  mockData[table] = [...data];
}

// Helper para obtener datos de una tabla
export function getMockData(table: string) {
  return [...(mockData[table] || [])];
}

// Mock de query builder
class MockQueryBuilder {
  private table: string;
  private filters: Array<{ type: string; field: string; value: any }> = [];
  private selects: string[] = ['*'];
  private orderBy?: { field: string; ascending: boolean };
  private limitCount?: number;
  private singleMode = false;
  private maybeSingleMode = false;
  private insertData?: any;
  private updateData?: any;
  private deleteMode = false;

  constructor(table: string) {
    this.table = table;
  }

  select(fields: string) {
    this.selects = fields.split(',').map((f) => f.trim());
    return this;
  }

  eq(field: string, value: any) {
    this.filters.push({ type: 'eq', field, value });
    return this;
  }

  neq(field: string, value: any) {
    this.filters.push({ type: 'neq', field, value });
    return this;
  }

  in(field: string, values: any[]) {
    this.filters.push({ type: 'in', field, value: values });
    return this;
  }

  gte(field: string, value: any) {
    this.filters.push({ type: 'gte', field, value });
    return this;
  }

  lte(field: string, value: any) {
    this.filters.push({ type: 'lte', field, value });
    return this;
  }

  gt(field: string, value: any) {
    this.filters.push({ type: 'gt', field, value });
    return this;
  }

  lt(field: string, value: any) {
    this.filters.push({ type: 'lt', field, value });
    return this;
  }

  or(condition: string) {
    // Simplificado: parsear condiciones OR básicas
    this.filters.push({ type: 'or', field: '', value: condition });
    return this;
  }

  order(field: string, options?: { ascending: boolean }) {
    this.orderBy = { field, ascending: options?.ascending ?? true };
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  single() {
    this.singleMode = true;
    return this;
  }

  maybeSingle() {
    this.maybeSingleMode = true;
    return this;
  }

  insert(data: any) {
    this.insertData = Array.isArray(data) ? data : [data];
    return this;
  }

  update(data: any) {
    this.updateData = data;
    return this;
  }

  delete() {
    this.deleteMode = true;
    return this;
  }

  private applyFilters(data: any[]): any[] {
    let result = [...data];

    for (const filter of this.filters) {
      if (filter.type === 'eq') {
        result = result.filter((item) => item[filter.field] === filter.value);
      } else if (filter.type === 'neq') {
        result = result.filter((item) => item[filter.field] !== filter.value);
      } else if (filter.type === 'in') {
        result = result.filter((item) => filter.value.includes(item[filter.field]));
      } else if (filter.type === 'gte') {
        result = result.filter((item) => item[filter.field] >= filter.value);
      } else if (filter.type === 'lte') {
        result = result.filter((item) => item[filter.field] <= filter.value);
      } else if (filter.type === 'gt') {
        result = result.filter((item) => item[filter.field] > filter.value);
      } else if (filter.type === 'lt') {
        result = result.filter((item) => item[filter.field] < filter.value);
      } else if (filter.type === 'or') {
        // Parsear condiciones OR básicas como "field.is.null,field.eq."
        const conditions = filter.value.split(',');
        result = result.filter((item) => {
          return conditions.some((cond: string) => {
            if (cond.includes('.is.null')) {
              const field = cond.split('.is.null')[0];
              return item[field] === null || item[field] === undefined;
            }
            if (cond.includes('.eq.')) {
              const [field, value] = cond.split('.eq.');
              return item[field] === (value || '');
            }
            return false;
          });
        });
      }
    }

    // Aplicar ordenamiento
    if (this.orderBy) {
      result.sort((a, b) => {
        const aVal = a[this.orderBy!.field];
        const bVal = b[this.orderBy!.field];
        if (this.orderBy!.ascending) {
          return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
        } else {
          return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
        }
      });
    }

    // Aplicar límite
    if (this.limitCount) {
      result = result.slice(0, this.limitCount);
    }

    return result;
  }

  private selectFields(data: any[]): any[] {
    if (this.selects.includes('*')) {
      return data;
    }
    return data.map((item) => {
      const selected: any = {};
      this.selects.forEach((field) => {
        if (field.includes('(') && field.includes(')')) {
          // Manejar relaciones como "mesas(id, name)"
          const match = field.match(/(\w+)\(([^)]+)\)/);
          if (match) {
            const relationTable = match[1];
            const relationFields = match[2].split(',').map((f) => f.trim());
            if (item[relationTable]) {
              const relationData = Array.isArray(item[relationTable])
                ? item[relationTable]
                : [item[relationTable]];
              selected[relationTable] = relationData.map((rel: any) => {
                const relObj: any = {};
                relationFields.forEach((f) => {
                  relObj[f] = rel[f];
                });
                return relObj;
              });
            }
          }
        } else {
          selected[field] = item[field];
        }
      });
      return selected;
    });
  }

  async execute(): Promise<{ data: any; error: any }> {
    try {
      // Operación INSERT
      if (this.insertData) {
        const newItems = this.insertData.map((item: any, index: number) => ({
          ...item,
          id: item.id || `${this.table}_${Date.now()}_${index}`,
          created_at: item.created_at || new Date().toISOString(),
          updated_at: item.updated_at || new Date().toISOString(),
        }));
        mockData[this.table].push(...newItems);
        const result = this.singleMode ? newItems[0] : newItems;
        return { data: result, error: null };
      }

      // Operación UPDATE
      if (this.updateData) {
        const items = mockData[this.table];
        let updated = 0;
        items.forEach((item, index) => {
          let matches = true;
          for (const filter of this.filters) {
            if (filter.type === 'eq' && item[filter.field] !== filter.value) {
              matches = false;
              break;
            }
            if (filter.type === 'gte' && item[filter.field] < filter.value) {
              matches = false;
              break;
            }
          }
          if (matches) {
            mockData[this.table][index] = {
              ...item,
              ...this.updateData,
              updated_at: new Date().toISOString(),
            };
            updated++;
          }
        });
        return { data: updated > 0 ? mockData[this.table] : null, error: null };
      }

      // Operación DELETE
      if (this.deleteMode) {
        const items = mockData[this.table];
        const originalLength = items.length;
        mockData[this.table] = items.filter((item) => {
          for (const filter of this.filters) {
            if (filter.type === 'eq' && item[filter.field] !== filter.value) {
              return true;
            }
          }
          return false;
        });
        return { data: null, error: null };
      }

      // Operación SELECT
      let result = this.applyFilters(mockData[this.table] || []);
      
      // Manejar relaciones si están en los selects
      for (const selectField of this.selects) {
        if (selectField.includes('(') && selectField.includes(')')) {
          const match = selectField.match(/(\w+)\(([^)]+)\)/);
          if (match) {
            const relationTable = match[1];
            const relationFields = match[2].split(',').map((f) => f.trim());
            
            // Para cada item, buscar relaciones
            result = result.map((item: any) => {
              if (item[relationTable + '_id'] || item[relationTable]) {
                const relationId = item[relationTable + '_id'] || item[relationTable];
                const relationData = mockData[relationTable] || [];
                const related = relationData.find((r: any) => r.id === relationId);
                
                if (related) {
                  const relationObj: any = {};
                  relationFields.forEach((f) => {
                    relationObj[f] = related[f];
                  });
                  item[relationTable] = relationObj;
                }
              }
              return item;
            });
          }
        }
      }
      
      result = this.selectFields(result);

      if (this.singleMode) {
        if (result.length === 0) {
          return {
            data: null,
            error: { message: 'No rows found', code: 'PGRST116' },
          };
        }
        if (result.length > 1) {
          return {
            data: null,
            error: { message: 'Multiple rows found', code: 'PGRST116' },
          };
        }
        return { data: result[0], error: null };
      }

      if (this.maybeSingleMode) {
        if (result.length === 0) {
          return { data: null, error: null };
        }
        return { data: result[0], error: null };
      }

      return { data: result, error: null };
    } catch (error: any) {
      return { data: null, error: { message: error.message, code: 'MOCK_ERROR' } };
    }
  }
}

// Mock del cliente Supabase
export const createMockSupabaseClient = () => {
  const client: any = {
    from: (table: string) => {
      const builder = new MockQueryBuilder(table);
      
      const createChain = (b: MockQueryBuilder) => {
        const chain: any = {
          eq: (field: string, value: any) => {
            b.eq(field, value);
            return chain;
          },
          neq: (field: string, value: any) => {
            b.neq(field, value);
            return chain;
          },
          in: (field: string, values: any[]) => {
            b.in(field, values);
            return chain;
          },
          gte: (field: string, value: any) => {
            b.gte(field, value);
            return chain;
          },
          lte: (field: string, value: any) => {
            b.lte(field, value);
            return chain;
          },
          gt: (field: string, value: any) => {
            b.gt(field, value);
            return chain;
          },
          lt: (field: string, value: any) => {
            b.lt(field, value);
            return chain;
          },
          or: (condition: string) => {
            b.or(condition);
            return chain;
          },
          order: (field: string, options?: { ascending: boolean }) => {
            b.order(field, options);
            return chain;
          },
          limit: (count: number) => {
            b.limit(count);
            return chain;
          },
          single: async () => {
            b.single();
            return b.execute();
          },
          maybeSingle: async () => {
            b.maybeSingle();
            return b.execute();
          },
        };
        return chain;
      };

      return {
        select: (fields?: string) => {
          if (fields) builder.select(fields);
          const chain = createChain(builder);
          chain.then = async (resolve: any) => {
            const result = await builder.execute();
            return resolve(result);
          };
          return chain;
        },
        insert: (data: any) => {
          builder.insert(data);
          return {
            select: (fields?: string) => {
              if (fields) builder.select(fields);
              return {
                single: async () => {
                  builder.single();
                  return builder.execute();
                },
              };
            },
          };
        },
        update: (data: any) => {
          builder.update(data);
          const chain = createChain(builder);
          chain.select = (fields?: string) => {
            if (fields) builder.select(fields);
            return {
              single: async () => {
                builder.single();
                return builder.execute();
              },
            };
          };
          return chain;
        },
        delete: () => {
          builder.delete();
          const chain = createChain(builder);
          return chain;
        },
      };
    },
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: null }, error: null }),
      getSession: jest.fn().mockResolvedValue({ data: { session: null }, error: null }),
    },
  };

  return client;
};

// Exportar mock por defecto
export default createMockSupabaseClient;

