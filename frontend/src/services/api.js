// src/services/api.js
import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: BASE, timeout: 20000, headers: { 'Content-Type': 'application/json' } });

export const setAuthToken   = (t) => { api.defaults.headers.common['Authorization'] = `Bearer ${t}`; };
export const clearAuthToken = ()  => { delete api.defaults.headers.common['Authorization']; };

let refreshing = false, queue = [];
api.interceptors.response.use(r => r, async err => {
  const orig = err.config;
  if (err.response?.status === 401 && !orig._retry) {
    if (refreshing) return new Promise((res, rej) => queue.push({ res, rej })).then(t => { orig.headers['Authorization'] = `Bearer ${t}`; return api(orig); });
    orig._retry = true; refreshing = true;
    try {
      const rf = localStorage.getItem('fh_refresh');
      if (!rf) throw new Error('no refresh');
      const { data } = await axios.post(`${BASE}/auth/refresh`, { refreshToken: rf });
      const { accessToken: at, refreshToken: rt } = data.data;
      localStorage.setItem('fh_token', at); localStorage.setItem('fh_refresh', rt);
      setAuthToken(at);
      queue.forEach(p => p.res(at)); queue = [];
      return api(orig);
    } catch (e) { localStorage.removeItem('fh_token'); localStorage.removeItem('fh_refresh'); clearAuthToken(); queue.forEach(p => p.rej(e)); queue = []; }
    finally { refreshing = false; }
  }
  return Promise.reject(err);
});

export const authAPI = {
  register: b     => api.post('/auth/register', b).then(r => r.data.data),
  login:   (e,p)  => api.post('/auth/login', { email:e, password:p }).then(r => r.data.data),
  firebaseLogin: idToken =>
    api.post('/auth/firebase', { idToken }).then(r => r.data.data),
  refresh: rf     => api.post('/auth/refresh', { refreshToken:rf }).then(r => r.data.data),
  logout:  rf     => api.post('/auth/logout', { refreshToken:rf }),
  me:      ()     => api.get('/auth/me').then(r => r.data.data),
  changePw:b      => api.patch('/auth/change-password', b),
};

export const workersAPI = {
  search:       p  => api.get('/workers', { params:p }).then(r => r.data.data),
  getProfile:   id => api.get(`/workers/${id}`).then(r => r.data.data),
  createProfile:b  => api.post('/workers/profile', b).then(r => r.data.data),
  updateProfile:b  => api.patch('/workers/profile', b).then(r => r.data.data),
  setAvail:     s  => api.patch('/workers/availability', { status:s }).then(r => r.data.data),
  dashboard:    () => api.get('/workers/dashboard/stats').then(r => r.data.data),
  addSkills:    s  => api.post('/workers/skills', { skills:s }).then(r => r.data.data),
  earningsChart:m  => api.get('/bookings/earnings/chart', { params:{ months:m } }).then(r => r.data.data),
};

export const categoriesAPI = {
  list:    ()    => api.get('/categories').then(r => r.data.data),
  workers: (s,p) => api.get(`/categories/${s}/workers`, { params:p }).then(r => r.data.data),
};

export const bookingsAPI = {
  create:       b       => api.post('/bookings', b).then(r => r.data.data),
  getById:      id      => api.get(`/bookings/${id}`).then(r => r.data.data),
  listMine:     p       => api.get('/bookings/my', { params:p }).then(r => r.data.data),
  updateStatus: (id,s,x)=> api.patch(`/bookings/${id}/status`, { status:s,...x }).then(r => r.data.data),
  getMessages:  id      => api.get(`/bookings/${id}/messages`).then(r => r.data.data),
  sendMessage:  (id,b)  => api.post(`/bookings/${id}/messages`, b).then(r => r.data.data),
  createReview: (id,b)  => api.post(`/bookings/${id}/reviews`, b).then(r => r.data.data),
};

export const paymentsAPI = {
  createIntent: bid => api.post('/payments/create-intent', { booking_id:bid }).then(r => r.data.data),
};

export const notificationsAPI = {
  list:        p => api.get('/notifications', { params:p }).then(r => r.data),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const withdrawalsAPI = {
  request: b  => api.post('/withdrawals', b).then(r => r.data.data),
  list:    p  => api.get('/withdrawals', { params:p }).then(r => r.data.data),
  balance: () => api.get('/withdrawals/balance').then(r => r.data.data),
};

export const aiAPI = {
  priceEstimate:   p => api.get('/ai/price-estimate',  { params:p }).then(r => r.data.data),
  recommendations: p => api.get('/ai/recommendations', { params:p }).then(r => r.data.data),
};

export const gigAPI = {
  create:   b    => api.post('/gigs', b).then(r => r.data.data),
  update:   (id,b)=> api.patch(`/gigs/${id}`, b).then(r => r.data.data),
  delete:   id   => api.delete(`/gigs/${id}`),
  listMine: p    => api.get('/gigs/my', { params:p }).then(r => r.data.data),
  getById:  id   => api.get(`/gigs/${id}`).then(r => r.data.data),
  list:     p    => api.get('/gigs', { params:p }).then(r => r.data.data),
};

export const verifyAPI = {
  submit:  b => api.post('/verify/id', b).then(r => r.data.data),
  status:  () => api.get('/verify/status').then(r => r.data.data),
};

export default api;
