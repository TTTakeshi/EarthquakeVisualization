/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  basePath: "/EarthquakeVisualization",
  trailingSlash: true,
  typedRoutes: true
};

export default nextConfig;