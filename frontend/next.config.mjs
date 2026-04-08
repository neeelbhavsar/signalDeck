const isPackageBuild = process.env.SIGNALDECK_STATIC_EXPORT === "true";
const mountPath = process.env.SIGNALDECK_BASE_PATH || "/signaldeck";

const nextConfig = {
  experimental: {
    typedRoutes: false
  },
  // Enable static export when building for the npm package
  ...(isPackageBuild && {
    output: "export",
    basePath: mountPath,
    images: { unoptimized: true }
  })
};

export default nextConfig;
