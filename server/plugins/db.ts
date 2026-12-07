import { useSqlite } from '~~/server/utils/db';

// 启动即初始化数据库：建表失败在这里直接暴露，而不是等到第一个请求。
export default defineNitroPlugin(() => {
  useSqlite();
});
