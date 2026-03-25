import { getSupabase } from '../lib/supabase';
import { Product, Order, Customer, User, Permissions } from '../types';

export const supabaseService = {
  // Products
  async getProducts() {
    const { data, error } = await getSupabase().from('products').select('*').order('name');
    if (error) throw error;
    return data.map(p => ({
      ...p,
      price: Number(p.price),
      costPrice: Number(p.cost_price),
      stock: Number(p.stock)
    })) as Product[];
  },
  async addProduct(product: Omit<Product, 'id'>) {
    const id = `p${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const { costPrice, ...rest } = product;
    console.log('Adding product to Supabase:', { ...rest, id, cost_price: costPrice });
    const { data, error } = await getSupabase().from('products').insert([{ 
      ...rest, 
      id,
      cost_price: costPrice 
    }]).select();
    
    if (error) {
      console.error('Supabase addProduct error:', error);
      throw error;
    }
    
    if (!data || data.length === 0) {
      console.error('Supabase addProduct returned no data');
      throw new Error('Không nhận được phản hồi từ server sau khi thêm sản phẩm.');
    }
    
    console.log('Product added successfully:', data[0]);
    return { 
      ...data[0], 
      price: Number(data[0].price),
      costPrice: Number(data[0].cost_price),
      stock: Number(data[0].stock)
    } as Product;
  },
  async updateProduct(product: Product) {
    const { costPrice, ...rest } = product;
    const { data, error } = await getSupabase().from('products').update({
      ...rest,
      cost_price: costPrice
    }).eq('id', product.id).select();
    if (error) throw error;
    return { 
      ...data[0], 
      price: Number(data[0].price),
      costPrice: Number(data[0].cost_price),
      stock: Number(data[0].stock)
    } as Product;
  },
  async deleteProduct(id: string) {
    const { error } = await getSupabase().from('products').delete().eq('id', id);
    if (error) throw error;
  },
  async updateStock(id: string, newStock: number) {
    const { error } = await getSupabase().from('products').update({ stock: newStock }).eq('id', id);
    if (error) throw error;
  },

  // Customers
  async getCustomers() {
    const { data, error } = await getSupabase().from('customers').select('*').order('name');
    if (error) throw error;
    
    // We need to fetch purchase history separately or join
    // For simplicity, we'll just return the customers and handle history via orders
    return data.map(c => ({ ...c, purchaseHistory: [] })) as Customer[];
  },
  async addCustomer(customer: Omit<Customer, 'id'>) {
    const id = `c${Date.now()}`;
    const { name, phone, address } = customer;
    const { data, error } = await getSupabase().from('customers').insert([{ id, name, phone, address }]).select();
    if (error) throw error;
    return { ...data[0], purchaseHistory: [] } as Customer;
  },
  async updateCustomer(customer: Customer) {
    const { name, phone, address } = customer;
    const { data, error } = await getSupabase().from('customers').update({ name, phone, address }).eq('id', customer.id).select();
    if (error) throw error;
    return { ...data[0], purchaseHistory: customer.purchaseHistory } as Customer;
  },
  async deleteCustomer(id: string) {
    const { error } = await getSupabase().from('customers').delete().eq('id', id);
    if (error) throw error;
  },

  // Orders
  async getOrders() {
    const { data, error } = await getSupabase()
      .from('orders')
      .select(`
        *,
        order_items (*)
      `)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return data.map(o => ({
      ...o,
      customerId: o.customer_id,
      customerName: o.customer_name,
      totalAmount: Number(o.total_amount || 0),
      items: (o.order_items || []).map((item: any) => ({
        productId: item.product_id,
        productName: item.product_name,
        quantity: Number(item.quantity || 0),
        price: Number(item.price || 0),
        costPrice: Number(item.cost_price || 0)
      })),
      createdAt: o.created_at
    })) as Order[];
  },
  async addOrder(order: Omit<Order, 'id'>) {
    const id = `ORD${Math.floor(Math.random() * 10000)}`;
    const { customerId, customerName, totalAmount, status, items } = order;
    
    // 1. Insert Order
    const { error: orderError } = await getSupabase().from('orders').insert([{
      id,
      customer_id: customerId,
      customer_name: customerName,
      total_amount: totalAmount,
      status
    }]);
    
    if (orderError) throw orderError;
    
    // 2. Insert Order Items
    const itemsToInsert = items.map(item => ({
      order_id: id,
      product_id: item.productId,
      product_name: item.productName,
      quantity: item.quantity,
      price: item.price,
      cost_price: item.costPrice
    }));
    
    const { error: itemsError } = await getSupabase().from('order_items').insert(itemsToInsert);
    if (itemsError) throw itemsError;
    
    return { ...order, id, createdAt: new Date().toISOString() } as Order;
  },
  async updateOrderStatus(id: string, status: Order['status']) {
    const { error } = await getSupabase().from('orders').update({ status }).eq('id', id);
    if (error) throw error;
  },
  async deleteOrder(id: string) {
    // Delete order items first (if no CASCADE)
    const { error: itemsError } = await getSupabase().from('order_items').delete().eq('order_id', id);
    if (itemsError) throw itemsError;
    
    // Then delete the order
    const { error: orderError } = await getSupabase().from('orders').delete().eq('id', id);
    if (orderError) throw orderError;
  },

  // Users & Auth
  async getUsers() {
    const { data, error } = await getSupabase().from('app_users').select('*');
    if (error) throw error;
    return data as any[];
  },
  async login(identifier: string, password?: string) {
    const { data, error } = await getSupabase()
      .from('app_users')
      .select('*')
      .or(`username.eq.${identifier},email.eq.${identifier},phone.eq.${identifier}`)
      .eq('password', password)
      .single();
    
    if (error) return null;
    return data as User;
  },
  async register(user: any) {
    const { data, error } = await getSupabase().from('app_users').insert([{
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone,
      password: user.password,
      role: user.role,
      name: user.name,
      permissions: user.permissions
    }]).select();
    if (error) throw error;
    return data[0];
  },
  async updatePermissions(userId: string, permissions: Permissions) {
    const { error } = await getSupabase().from('app_users').update({ permissions }).eq('id', userId);
    if (error) throw error;
  }
};
