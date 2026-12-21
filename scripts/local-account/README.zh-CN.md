# 本地账户持久化

源代码检出、便携式包和桌面运行时**仅**共享当前 OS 用户的客户端身份。分支端口、浏览器配置文件、IndexedDB 作品、AI 设置和手稿保持独立。不会在仓库、构建输出、包或导出的作品中写入任何凭据。

环回运行时先恢复账号，再加载应用入口。现有邮件验证和服务器签发的不透明客户端令牌仍是权威；这不会增加匿名绕过方式，也不会增加 provider 或 service-role 凭据。普通托管站点和 Android 仍使用现有的来源或应用存储。Showcase 构建和隔离的 Playwright 夹具不使用此桥接。

专用缓存位于 macOS 的Application Support文件夹、Windows 的 LocalAppData 或 Linux 的 `~/.local/share` 下的 `StoryForgeAccount` 中。它以账户服务来源为范围，在 POSIX 系统上使用 `0700` 权限的目录和 `0600` 权限的原子 JSON 文件。Windows 使用当前用户的专用 LocalAppData 权限。这是一个本地客户端凭证缓存，而非加密钥匙串；请相应地保护操作系统账户。
`STORYFORGE_ACCOUNT_STATE_DIR` 为隔离测试选择独立的缓存，而桌面的 `STORYFORGE_TEST_USER_DATA` 始终使用其专用的测试缓存。

现有的浏览器登录仅被采纳到从未使用的缓存中。登出操作写入一个空修订版本，而不是删除缓存；过期的分支无法恢复旧的凭据。比较并交换写入会序列化登录/登出以及账户切换。其他窗口在获得焦点或可见的前台检查时刷新身份。当身份变得不可用时，活动编辑器保留对本地工作的访问权限。服务器端的撤销/过期仍然有效；现有的客户端活动路由会更新有效的会话。本地/网络错误不会删除当前源的登录。

该端点仅接受带有显式请求头的环回、同源 JSON 请求；它没有 CORS 权限，没有重定向，也没有公共/静态文件路由。请求和错误日志中绝不记录凭据或私有路径。引导程序不包含嵌入式用户数据，并以`no-store`和同源资源策略提供。第三方框架/源、局域网客户端和恶意 Host 请求头均会被拒绝。

Checks:

```sh
node --test scripts/local-account/store.test.mjs scripts/local-account/bridge.test.mjs scripts/distribution/server.test.mjs
node --test scripts/local-account/browser-smoke.mjs
npx playwright test --config playwright.account.config.ts
```

浏览器冒烟测试使用全新的测试配置文件、两个独立的环回源、重启的运行时以及一个可丢弃的私有目录。它不发送真实电子邮件，也从不访问用户浏览器配置文件。生产环境包创建仅包含运行时代码。已运行的开发服务器需要正常重启以加载新安装的桥接；此模块不会强制重启任何服务。

Store 回归测试仅向可丢弃的夹具注入故障。它们检查严格身份字段类型、失败所有者印章后释放拥有的锁、以及保留写操作和清理错误。原子重命名后的清理失败仍为未知确认，而非成功或隐藏重试。