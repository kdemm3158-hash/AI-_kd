const baseUrl = process.env.DEMO_URL || "http://localhost:3000";

try {
  const response = await fetch(`${baseUrl}/api/demo/reset`, { method: "POST" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  console.log(data.message);
} catch (error) {
  console.error(`无法重置 Demo 数据。请先运行 npm run dev，再执行 npm run reset-demo。\n${error.message}`);
  process.exitCode = 1;
}

