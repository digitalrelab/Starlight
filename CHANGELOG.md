# Changelog

## [0.42.0](https://github.com/digitalrelab/Starlight/compare/v0.41.0...v0.42.0) (2026-12-20)


### Features

* **approvals:** allow secret reuse within a chat ([#707](https://github.com/digitalrelab/Starlight/issues/707)) ([fbfdd79](https://github.com/digitalrelab/Starlight/commit/fbfdd79e32802ff994164b3a7b6a1bc840a2b5f2))
* **chat:** find text in the current conversation ([#710](https://github.com/digitalrelab/Starlight/issues/710)) ([4d6bab2](https://github.com/digitalrelab/Starlight/commit/4d6bab2f1a8ac504ba058ec0655ada68c4d94e26))
* **host:** run commands on Windows ([#705](https://github.com/digitalrelab/Starlight/issues/705)) ([64c1ff0](https://github.com/digitalrelab/Starlight/commit/64c1ff033e9d40cf25a6c29bb6160c5b61a307b9))


### Bug Fixes

* **agent:** keep message suggestions visible across chat updates ([#708](https://github.com/digitalrelab/Starlight/issues/708)) ([016cde9](https://github.com/digitalrelab/Starlight/commit/016cde95fe32089776ed638d3368a1161b0509c3))

## [0.41.0](https://github.com/digitalrelab/Starlight/compare/v0.40.0...v0.41.0) (2026-12-19)


### Features

* **agent:** give chat titles the full row and move the time below ([#702](https://github.com/digitalrelab/Starlight/issues/702)) ([848691c](https://github.com/digitalrelab/Starlight/commit/848691c9eb9c261553f5602600510b890162f979))
* **agent:** suggest the next message in Claude chats ([#699](https://github.com/digitalrelab/Starlight/issues/699)) ([a2692af](https://github.com/digitalrelab/Starlight/commit/a2692af774edb189ba94c48c6e4baaaf3ea506e0))
* **agent:** suggest the next message in Codex chats ([#700](https://github.com/digitalrelab/Starlight/issues/700)) ([003ab89](https://github.com/digitalrelab/Starlight/commit/003ab897acf80405ace9e20d8a714081c31a7a0f))
* **menus:** every chat menu offers Rename ([#694](https://github.com/digitalrelab/Starlight/issues/694)) ([3289505](https://github.com/digitalrelab/Starlight/commit/32895053c65e482da25a89aaf9076f5cb794a34d))


### Bug Fixes

* **agent:** start Codex chats however many tools are connected ([#696](https://github.com/digitalrelab/Starlight/issues/696)) ([6875aa8](https://github.com/digitalrelab/Starlight/commit/6875aa85a7475b47475fa220fe0f2187bb66def1))


### Performance Improvements

* **agent:** reuse unchanged history when opening a chat ([#698](https://github.com/digitalrelab/Starlight/issues/698)) ([07edde8](https://github.com/digitalrelab/Starlight/commit/07edde82b6cd8113f4da9cbb31635ee189ee4374))
* **desktop:** reduce repeated work when browsing media and typing in chats ([#697](https://github.com/digitalrelab/Starlight/issues/697)) ([9458b93](https://github.com/digitalrelab/Starlight/commit/9458b93d4df625da56d595a7388a7dc9787d3326))
* **git:** start chat comparisons alongside status when switching projects ([#704](https://github.com/digitalrelab/Starlight/issues/704)) ([bf62b77](https://github.com/digitalrelab/Starlight/commit/bf62b7782c2a63f362f54f5cf4511942dcb67cbe))

## [0.40.0](https://github.com/digitalrelab/Starlight/compare/v0.39.0...v0.40.0) (2026-12-12)


### Features

* **agent:** make the chat audio player taller ([#686](https://github.com/digitalrelab/Starlight/issues/686)) ([0a16b30](https://github.com/digitalrelab/Starlight/commit/0a16b30d78e7bf68747692da8583578ef7e013c9))
* **composer:** image chips show a card like other mentions ([#687](https://github.com/digitalrelab/Starlight/issues/687)) ([b1dc438](https://github.com/digitalrelab/Starlight/commit/b1dc43820546abd6e2ac3c57e660bac224a5aae7))
* **files:** Copy puts a single image's pixels on the clipboard ([#680](https://github.com/digitalrelab/Starlight/issues/680)) ([4ed543c](https://github.com/digitalrelab/Starlight/commit/4ed543ce3931740e6bdd4f5b95b638261bacc641))
* **mentions:** same card and double-click open in every editor ([#685](https://github.com/digitalrelab/Starlight/issues/685)) ([79b8e5d](https://github.com/digitalrelab/Starlight/commit/79b8e5d3d0b7506bd9572c955e0da61d3a62c7b6))
* **menus:** multi-selection menu names the count and keeps only shared actions ([#692](https://github.com/digitalrelab/Starlight/issues/692)) ([e5313ad](https://github.com/digitalrelab/Starlight/commit/e5313ad3d4fabe26df05e33781c297a4fb1da21c))
* **menus:** one file menu everywhere, with text actions on right-click ([#688](https://github.com/digitalrelab/Starlight/issues/688)) ([7d683c0](https://github.com/digitalrelab/Starlight/commit/7d683c03ab593dc455bb4e09a9bc1203bca397fc))
* **menus:** Open and Go to Folder first in every item menu ([#683](https://github.com/digitalrelab/Starlight/issues/683)) ([8a23d5d](https://github.com/digitalrelab/Starlight/commit/8a23d5de0b377261ab959f0dd3a3d83afed76418))
* **references:** mention from the current project first ([#684](https://github.com/digitalrelab/Starlight/issues/684)) ([0495f34](https://github.com/digitalrelab/Starlight/commit/0495f343aaa321f4ffbbcc8043e083d9d9ded9c4))


### Bug Fixes

* **menus:** project folder gets the folder menu, without Trash ([#693](https://github.com/digitalrelab/Starlight/issues/693)) ([8ff3de1](https://github.com/digitalrelab/Starlight/commit/8ff3de1b5b9f4bb6f6394025fe250b0643c33530))
* **menus:** show a loading row while a file's menu items load ([#690](https://github.com/digitalrelab/Starlight/issues/690)) ([5d473f0](https://github.com/digitalrelab/Starlight/commit/5d473f021396360b4c52f1b3dad524069735ff95))
* **references:** a double-click opens a chip once ([#689](https://github.com/digitalrelab/Starlight/issues/689)) ([a44945c](https://github.com/digitalrelab/Starlight/commit/a44945c45aa9e9087dbdbc9ab699eaaffde73772))


### Performance Improvements

* **menus:** open file's menu uses what the viewer already loaded ([#691](https://github.com/digitalrelab/Starlight/issues/691)) ([a26f86e](https://github.com/digitalrelab/Starlight/commit/a26f86e22b4aa61082a053841e0da5efdae51d69))


### Reverts

* **files:** Copy copies the file again, matching ⌘C ([#682](https://github.com/digitalrelab/Starlight/issues/682)) ([d2da515](https://github.com/digitalrelab/Starlight/commit/d2da515f31267e2f78aecfe421e5b6ef2a154460))

## [0.39.0](https://github.com/digitalrelab/Starlight/compare/v0.38.0...v0.39.0) (2026-12-11)


### Features

* **chat:** right-click menu for images in chats ([#663](https://github.com/digitalrelab/Starlight/issues/663)) ([1f4d3da](https://github.com/digitalrelab/Starlight/commit/1f4d3da258d2f6e75cf6ef796601ca6a33c17c47))
* **files:** file menus on edited files and document embeds ([#667](https://github.com/digitalrelab/Starlight/issues/667)) ([a04d505](https://github.com/digitalrelab/Starlight/commit/a04d505f2776cbea03fdb2ee59a26e2a7b842e51))
* **files:** one-click Copy first in file menus, details under Copy As ([#677](https://github.com/digitalrelab/Starlight/issues/677)) ([c054912](https://github.com/digitalrelab/Starlight/commit/c05491229baa41c25d20f9922fef1e73a29aa307))
* **mcp:** follow generation jobs and show their results in chats ([#675](https://github.com/digitalrelab/Starlight/issues/675)) ([750b1db](https://github.com/digitalrelab/Starlight/commit/750b1dbc780319f7e2f1a05984965d46c7d31f40))
* **mcp:** offer connected MCP servers' tools to agents ([#662](https://github.com/digitalrelab/Starlight/issues/662)) ([e710381](https://github.com/digitalrelab/Starlight/commit/e710381aeca9f0f6be6c2cd32c2a2812cd24b5ee))
* **settings:** MCP servers page ([#660](https://github.com/digitalrelab/Starlight/issues/660)) ([314e848](https://github.com/digitalrelab/Starlight/commit/314e848c30f6a59090d95ba1da2e4032fc27bcc6))


### Bug Fixes

* **chat:** keep right-clicked chip highlighted while its menu is open ([#668](https://github.com/digitalrelab/Starlight/issues/668)) ([7253e5c](https://github.com/digitalrelab/Starlight/commit/7253e5cdc1f045e0f9e7c56cf8f7ec4776785bf4))
* **chat:** keep the original image when copying a chat image ([#671](https://github.com/digitalrelab/Starlight/issues/671)) ([a2b6fa2](https://github.com/digitalrelab/Starlight/commit/a2b6fa23dd9bedae5a043c108aac82f817871c77))
* **chat:** ring the right-clicked image while its menu is open ([#672](https://github.com/digitalrelab/Starlight/issues/672)) ([837b07c](https://github.com/digitalrelab/Starlight/commit/837b07cff6917ebd521ee172055d47af62d4a6a6))
* **command-palette:** hold "No results" until file search answers ([#666](https://github.com/digitalrelab/Starlight/issues/666)) ([93b9de6](https://github.com/digitalrelab/Starlight/commit/93b9de6248136f8ac203ba9b356b0afba571de8d))
* **command-palette:** keep "No results" while a search is pending ([#669](https://github.com/digitalrelab/Starlight/issues/669)) ([d6844ae](https://github.com/digitalrelab/Starlight/commit/d6844ae93bb0a54dd9ad7cdd47f8f40aec9a4d8c))
* **command-palette:** steady, dimmed search-all-projects row ([#664](https://github.com/digitalrelab/Starlight/issues/664)) ([f652687](https://github.com/digitalrelab/Starlight/commit/f652687ca80c9c4fb95e89de87440968c7d3ba9f))
* **mcp:** hide tools meant only for a server's own widget ([#665](https://github.com/digitalrelab/Starlight/issues/665)) ([68477c3](https://github.com/digitalrelab/Starlight/commit/68477c3cf476a1d5b6e82d559ac8d7ee00cd3524))
* **ui:** bound project scope menu and tighten picker spacing ([#670](https://github.com/digitalrelab/Starlight/issues/670)) ([5171872](https://github.com/digitalrelab/Starlight/commit/5171872d9ed38e4494b3c20452add9ef55001338))
* **ui:** say "No matches" in every filtered list ([#678](https://github.com/digitalrelab/Starlight/issues/678)) ([08a70d1](https://github.com/digitalrelab/Starlight/commit/08a70d12719217ece5b742e79b0f9452da510921))

## [0.38.0](https://github.com/digitalrelab/Starlight/compare/v0.37.0...v0.38.0) (2026-12-11)


### Features

* **command-palette:** scope search to the current project ([#657](https://github.com/digitalrelab/Starlight/issues/657)) ([5c9ef4f](https://github.com/digitalrelab/Starlight/commit/5c9ef4f1e3aa4bf4db1cc7b3417ff91b96d2003c))
* **files:** copy selected files with ⌘C ([#656](https://github.com/digitalrelab/Starlight/issues/656)) ([97a0053](https://github.com/digitalrelab/Starlight/commit/97a00533bf19b44afedb64dd27239256ac52b637))
* **files:** paste files and folders from the clipboard ([#651](https://github.com/digitalrelab/Starlight/issues/651)) ([0d6c835](https://github.com/digitalrelab/Starlight/commit/0d6c835fb9313a5be1a46338955b8ffee162f5a1))
* **files:** select pasted items ([#655](https://github.com/digitalrelab/Starlight/issues/655)) ([58f096a](https://github.com/digitalrelab/Starlight/commit/58f096a7bd07c57774653867ac555be36a0fbb83))
* **mcp:** connect and sign in to MCP servers ([#658](https://github.com/digitalrelab/Starlight/issues/658)) ([7e322a3](https://github.com/digitalrelab/Starlight/commit/7e322a37170d421afa6c29c00c6f33089df63b69))


### Bug Fixes

* **files:** keep the original image when copying an image ([#659](https://github.com/digitalrelab/Starlight/issues/659)) ([f4007eb](https://github.com/digitalrelab/Starlight/commit/f4007eb860f0298e9ba2164ded8afca4f8e2f485))
* **references:** resolve links without the project folder name ([#652](https://github.com/digitalrelab/Starlight/issues/652)) ([903689c](https://github.com/digitalrelab/Starlight/commit/903689c3830741badc83b19014f28e4044bd4e73))

## [0.37.0](https://github.com/digitalrelab/Starlight/compare/v0.36.0...v0.37.0) (2026-12-11)


### Features

* **files:** copy files and folders to the clipboard ([#650](https://github.com/digitalrelab/Starlight/issues/650)) ([43d498e](https://github.com/digitalrelab/Starlight/commit/43d498eb0035bb6ffcdeb7254615a82552b7fbd7))
* **files:** copy images to the clipboard ([#648](https://github.com/digitalrelab/Starlight/issues/648)) ([eaaf9da](https://github.com/digitalrelab/Starlight/commit/eaaf9da34773b625b0b2c9af8b01ad3285934fc2))

## [0.36.0](https://github.com/digitalrelab/Starlight/compare/v0.35.0...v0.36.0) (2026-12-06)


### Features

* **agent:** show when a subagent moves to the background ([#647](https://github.com/digitalrelab/Starlight/issues/647)) ([804d6bb](https://github.com/digitalrelab/Starlight/commit/804d6bbc16cab2da862cb82bacc8c5674a708f3d))
* **claude-code:** steer the main agent while its subagents run ([#646](https://github.com/digitalrelab/Starlight/issues/646)) ([000df85](https://github.com/digitalrelab/Starlight/commit/000df8542be456561843ef9849e0200b6a41c964))
* **desktop:** option-click an inspector value to exclude it from the filter ([#639](https://github.com/digitalrelab/Starlight/issues/639)) ([8b55c9f](https://github.com/digitalrelab/Starlight/commit/8b55c9f48b5376856786f4f227668c0bc29bd36b))
* **desktop:** press up in an empty composer to edit the last queued message ([#641](https://github.com/digitalrelab/Starlight/issues/641)) ([125dcc6](https://github.com/digitalrelab/Starlight/commit/125dcc61b74ce3c6bbbea25badfae5c90626c4a1))
* **projects:** open folders in one click everywhere ([#644](https://github.com/digitalrelab/Starlight/issues/644)) ([d09c579](https://github.com/digitalrelab/Starlight/commit/d09c5795fd73563fd08d9ee99253a47c5b0f394c))
* **settings:** disconnect Cloudflare to sign in again ([#645](https://github.com/digitalrelab/Starlight/issues/645)) ([487d7f1](https://github.com/digitalrelab/Starlight/commit/487d7f1ff22141e595ec723f2cb4afa0a6a2d55a))
* **updates:** name the release in update notes and split fixes from performance ([#638](https://github.com/digitalrelab/Starlight/issues/638)) ([682abd0](https://github.com/digitalrelab/Starlight/commit/682abd0624fc554d5cc72666d5c7c8cd404ce009))
* **welcome:** suggest folders and open them in one click ([#642](https://github.com/digitalrelab/Starlight/issues/642)) ([a40666f](https://github.com/digitalrelab/Starlight/commit/a40666f9ea2d5032caf632e088bb9cfc705985d6))

## [0.35.0](https://github.com/digitalrelab/Starlight/compare/v0.34.0...v0.35.0) (2026-12-05)


### Features

* **desktop:** add inspector values to the file filter ([#632](https://github.com/digitalrelab/Starlight/issues/632)) ([10e774b](https://github.com/digitalrelab/Starlight/commit/10e774be76ba6927bab00013466a01c15d7af28d))


### Bug Fixes

* **grid:** keep the grid layout memoized so measuring rows can't loop ([#636](https://github.com/digitalrelab/Starlight/issues/636)) ([92476e9](https://github.com/digitalrelab/Starlight/commit/92476e91c7302ffb4b4678e94be03677c5a8dd9d))


### Performance Improvements

* **host:** scope entry search by id range instead of walking folders ([#635](https://github.com/digitalrelab/Starlight/issues/635)) ([1e7c3d9](https://github.com/digitalrelab/Starlight/commit/1e7c3d9c41f63d49aaf41f02f93c31b824b40eb6))

## [0.34.0](https://github.com/digitalrelab/Starlight/compare/v0.33.0...v0.34.0) (2026-12-04)


### Features

* **agent:** hint at @ mentions in the new chat placeholder ([#627](https://github.com/digitalrelab/Starlight/issues/627)) ([1dce86e](https://github.com/digitalrelab/Starlight/commit/1dce86e9f7947b4ca60777ffdd13f4108092738d))
* **command-palette:** show more projects from cmd+k ([#614](https://github.com/digitalrelab/Starlight/issues/614)) ([77f2460](https://github.com/digitalrelab/Starlight/commit/77f24602f12eccf8ddefec080104c5659b74d7aa))


### Bug Fixes

* **agent:** keep the tray's width when a secret request comes or goes ([#613](https://github.com/digitalrelab/Starlight/issues/613)) ([a404d9c](https://github.com/digitalrelab/Starlight/commit/a404d9ce4c50c5824161ac17f09148b13864d3f1))
* **export:** copy PDFs under each platform's native clipboard formats ([#615](https://github.com/digitalrelab/Starlight/issues/615)) ([76a4013](https://github.com/digitalrelab/Starlight/commit/76a401390feff146e202429cdb510f3098cf3e32))


### Performance Improvements

* **agent:** keep a streaming reply's finished blocks from re-rendering on each chunk ([#620](https://github.com/digitalrelab/Starlight/issues/620)) ([69d1605](https://github.com/digitalrelab/Starlight/commit/69d16052b4d8c8b8e53bd903681d52486a91f07e))
* **browser:** prefetch files on hover and keyboard focus in listings ([#618](https://github.com/digitalrelab/Starlight/issues/618)) ([59c73a0](https://github.com/digitalrelab/Starlight/commit/59c73a01ba2ce2c7f959379c5b3c6800dc7176be))
* **cataloger:** leave web pages to on-demand sampling ([#623](https://github.com/digitalrelab/Starlight/issues/623)) ([6ac27f7](https://github.com/digitalrelab/Starlight/commit/6ac27f7446da02f076e03f7001fe26fe0a74777a))
* **codex:** retire the app server after ten idle minutes ([#622](https://github.com/digitalrelab/Starlight/issues/622)) ([d7cf57d](https://github.com/digitalrelab/Starlight/commit/d7cf57d39c4dcb5ad66840e70f6f1d33a0ae0573))
* **command-palette:** prefetch the highlighted file or folder ([#619](https://github.com/digitalrelab/Starlight/issues/619)) ([a0431c3](https://github.com/digitalrelab/Starlight/commit/a0431c368adfca0be472f962d8463a7f578bd940))
* **desktop:** check for updates and prune the thumbnail cache once the window shows ([#628](https://github.com/digitalrelab/Starlight/issues/628)) ([18568c2](https://github.com/digitalrelab/Starlight/commit/18568c2c68b15f27281641184ddb7fe1c2b6a2d2))
* **entries:** batch file changes and refetch only the links they touch ([#621](https://github.com/digitalrelab/Starlight/issues/621)) ([d9840b1](https://github.com/digitalrelab/Starlight/commit/d9840b14f730359117481c98bbf70cce2f5d1983))
* **grid:** preload thumbnails near the viewport and keep tiles mounted across reflows ([#626](https://github.com/digitalrelab/Starlight/issues/626)) ([b295993](https://github.com/digitalrelab/Starlight/commit/b2959935975cb834d141e8729786fb9ecc28dd53))
* **renderer:** follow stored values through one shared storage listener ([#631](https://github.com/digitalrelab/Starlight/issues/631)) ([4b5f6ef](https://github.com/digitalrelab/Starlight/commit/4b5f6efc04ef1ce1098eb2ee68de602ce502007a))
* **renderer:** release closed media players and long-parked pages ([#630](https://github.com/digitalrelab/Starlight/issues/630)) ([3bc7a32](https://github.com/digitalrelab/Starlight/commit/3bc7a322d05b310ca40809276092f66bfab923bd))
* **sqlite:** sync WAL commits normally, keep temp data in memory and enlarge the page cache ([#624](https://github.com/digitalrelab/Starlight/issues/624)) ([1194522](https://github.com/digitalrelab/Starlight/commit/11945228560526cd368b1421d7b64922255369ea))
* **usage:** sample usage without starting idle agent providers ([#625](https://github.com/digitalrelab/Starlight/issues/625)) ([a8c3202](https://github.com/digitalrelab/Starlight/commit/a8c32021725ee18a49880ec8087976ae019c3b37))

## [0.33.0](https://github.com/digitalrelab/Starlight/compare/v0.32.0...v0.33.0) (2026-12-03)


### Features

* **agent:** discard a chat's draft from its menu ([#606](https://github.com/digitalrelab/Starlight/issues/606)) ([8e7facb](https://github.com/digitalrelab/Starlight/commit/8e7facb5d9b64bc3ca9b6a974aeaee9d827c27aa))
* **agent:** discard drafts instead of deleting chats from the Drafts group ([#595](https://github.com/digitalrelab/Starlight/issues/595)) ([9e534b5](https://github.com/digitalrelab/Starlight/commit/9e534b52e5973e1d70ae660933dfa93dd8e20822))
* **agent:** discard the drafts of selected chats ([#609](https://github.com/digitalrelab/Starlight/issues/609)) ([552d39c](https://github.com/digitalrelab/Starlight/commit/552d39c3b32dd404f1a9a6de3e34c0e81ca8df46))
* **agent:** group ongoing chats with a draft under Drafts ([#591](https://github.com/digitalrelab/Starlight/issues/591)) ([6edcb9d](https://github.com/digitalrelab/Starlight/commit/6edcb9dc0da64d0bb2f7427f651855bdd86db4fe))
* **agent:** let agents give each secret a detail like its environment ([#592](https://github.com/digitalrelab/Starlight/issues/592)) ([b0f1c7c](https://github.com/digitalrelab/Starlight/commit/b0f1c7cc6553edbba4f9355649bd7aa02b3c06fc))
* **agent:** let agents say where to find each secret in its empty field ([#597](https://github.com/digitalrelab/Starlight/issues/597)) ([77be4c3](https://github.com/digitalrelab/Starlight/commit/77be4c3724a08cc0f6ec929038e9ce2ec801716c))
* **agent:** make the question card easier to scan ([#611](https://github.com/digitalrelab/Starlight/issues/611)) ([5fa7313](https://github.com/digitalrelab/Starlight/commit/5fa7313b05c79d503db50adea0c40280a4c795d4))
* **agent:** order drafts by when they were last edited ([#603](https://github.com/digitalrelab/Starlight/issues/603)) ([6b163cf](https://github.com/digitalrelab/Starlight/commit/6b163cfcae6c02234344ac57517dad1e3fe38abb))
* **app:** name cmd+k and cmd+o as go to anything and go to project ([#589](https://github.com/digitalrelab/Starlight/issues/589)) ([aae4b12](https://github.com/digitalrelab/Starlight/commit/aae4b128c5f77132aabbe55737052a613c156bee))
* **browser:** show real snapshots of HTML files as their thumbnails ([#590](https://github.com/digitalrelab/Starlight/issues/590)) ([2c562f6](https://github.com/digitalrelab/Starlight/commit/2c562f6021387a6c7a64d807c86ac6fc2a4110b0))
* **entry-actions:** copy names from the Copy submenu ([#612](https://github.com/digitalrelab/Starlight/issues/612)) ([5b05c48](https://github.com/digitalrelab/Starlight/commit/5b05c48b43ae74711d245c0b1735d1653a1545b8))
* **entry-actions:** group path copies under a Copy submenu ([#594](https://github.com/digitalrelab/Starlight/issues/594)) ([908d188](https://github.com/digitalrelab/Starlight/commit/908d188e48cd621e24c14ffcf9833b960045da35))
* **export:** calm the export dialog with plain format and folder values ([#605](https://github.com/digitalrelab/Starlight/issues/605)) ([b034878](https://github.com/digitalrelab/Starlight/commit/b03487867be39d3f34028e93fcd628f12785e1a5))
* **export:** embed a Markdown file's images in its exports ([#608](https://github.com/digitalrelab/Starlight/issues/608)) ([2989432](https://github.com/digitalrelab/Starlight/commit/2989432e9e7c97a4b0c77a5c57640b69f80f8566))
* **export:** export Markdown files as paged PDFs, images or standalone HTML ([#607](https://github.com/digitalrelab/Starlight/issues/607)) ([ed726a9](https://github.com/digitalrelab/Starlight/commit/ed726a9fc5a766d77edb9a245e3a2ba9389a625a))
* **export:** export SVG files as images or PDFs at their own size ([#587](https://github.com/digitalrelab/Starlight/issues/587)) ([ab2d92d](https://github.com/digitalrelab/Starlight/commit/ab2d92df588402278d62a31c8ece4ad1b460f0eb))
* **export:** show HEIC and TIFF images in Markdown exports ([#610](https://github.com/digitalrelab/Starlight/issues/610)) ([d71cf69](https://github.com/digitalrelab/Starlight/commit/d71cf6987ba2832470921c3733d7e3e7f48c7cab))


### Bug Fixes

* **agent:** state secret request rules without examples ([#600](https://github.com/digitalrelab/Starlight/issues/600)) ([69877b1](https://github.com/digitalrelab/Starlight/commit/69877b1427ab498a58da7f63061d4937ba811953))
* **agent:** state tool and chat instructions without examples ([#604](https://github.com/digitalrelab/Starlight/issues/604)) ([a587412](https://github.com/digitalrelab/Starlight/commit/a5874129ef87447a2025987a4fb6a2f906ab5610))
* **panel:** open context menus in unfocused columns by focusing them first ([#599](https://github.com/digitalrelab/Starlight/issues/599)) ([dfbfa99](https://github.com/digitalrelab/Starlight/commit/dfbfa995b0e6b652d4cbaf196aa1d4095036a230))
* **usage:** move windows that reset early into past windows ([#598](https://github.com/digitalrelab/Starlight/issues/598)) ([c927987](https://github.com/digitalrelab/Starlight/commit/c9279872b8d2fe78332c464475adcac33c0d1881))
* **usage:** show one current window per limit and skip unstarted windows ([#593](https://github.com/digitalrelab/Starlight/issues/593)) ([5812bc3](https://github.com/digitalrelab/Starlight/commit/5812bc3068b2acf3e332c6f1aec7b7ce3bc4d1f8))
* **usage:** stop recording usage windows that haven't started ([#596](https://github.com/digitalrelab/Starlight/issues/596)) ([ef865e1](https://github.com/digitalrelab/Starlight/commit/ef865e15fc22288143e5ad284a44c0d8a12cab6c))

## [0.32.0](https://github.com/digitalrelab/Starlight/compare/v0.31.0...v0.32.0) (2026-12-03)


### Features

* **agent:** answer the agents' own questions in the message box ([#572](https://github.com/digitalrelab/Starlight/issues/572)) ([b154f8e](https://github.com/digitalrelab/Starlight/commit/b154f8ed613f8ad564acda916ff096e10642122e))
* **agent:** give secret requests their own framed tray with larger fields ([#576](https://github.com/digitalrelab/Starlight/issues/576)) ([63f7c55](https://github.com/digitalrelab/Starlight/commit/63f7c55cb2882a9af03a12f12de7a738c3985377))
* **agent:** open a file actions menu from file links in chats ([#580](https://github.com/digitalrelab/Starlight/issues/580)) ([8c57f58](https://github.com/digitalrelab/Starlight/commit/8c57f581a3dfde79dfc9d256ecfa594b6490d13b))
* **agent:** show pull request numbers up front and keep chat row icons for pull requests ([#575](https://github.com/digitalrelab/Starlight/issues/575)) ([fc992d8](https://github.com/digitalrelab/Starlight/commit/fc992d8535b8f9f966e144e3c4f0b7b6ee23f14d))
* **app:** open chat actions from chat links and copy chat links ([#582](https://github.com/digitalrelab/Starlight/issues/582)) ([269d899](https://github.com/digitalrelab/Starlight/commit/269d8991b6ffba45262cc2bc8190d44715a0d990))
* **app:** open the file actions menu from file links anywhere ([#581](https://github.com/digitalrelab/Starlight/issues/581)) ([f622fc5](https://github.com/digitalrelab/Starlight/commit/f622fc5eba8bdb7b1a5c5b8eb36ca9d1a2c141a3))
* **browser:** offer the same file actions everywhere and copy relative paths ([#579](https://github.com/digitalrelab/Starlight/issues/579)) ([dad7ff6](https://github.com/digitalrelab/Starlight/commit/dad7ff643e73cfb83863ed5c6ce9615fe5188969))
* **browser:** open files in their default app, copy paths and show chat files in the file manager ([#577](https://github.com/digitalrelab/Starlight/issues/577)) ([471f66a](https://github.com/digitalrelab/Starlight/commit/471f66a04a66a9f44f713e5dd6a3b6261488ff37))
* **browser:** show files and folders in the file manager from their menus ([#573](https://github.com/digitalrelab/Starlight/issues/573)) ([897b587](https://github.com/digitalrelab/Starlight/commit/897b587ace540672d98fc20e73658e8e64ec9d7c))
* **command-palette:** open one palette from cmd+k and cmd+o with different starting order ([#585](https://github.com/digitalrelab/Starlight/issues/585)) ([e0cf341](https://github.com/digitalrelab/Starlight/commit/e0cf34117a25cd90e34fdf2546134ade8140794b))
* **export:** export chat images through the export dialog as PNG or JPEG ([#586](https://github.com/digitalrelab/Starlight/issues/586)) ([c2472ae](https://github.com/digitalrelab/Starlight/commit/c2472ae378b9b59330bd5333ca2de3383bdd6850))
* **export:** export chat pages and HTML files as images, PDFs or HTML ([#584](https://github.com/digitalrelab/Starlight/issues/584)) ([db9b7ca](https://github.com/digitalrelab/Starlight/commit/db9b7ca7847110873a91283d96969124bb89930e))
* **projects:** show the project folder and favorites in the file manager ([#574](https://github.com/digitalrelab/Starlight/issues/574)) ([81796a7](https://github.com/digitalrelab/Starlight/commit/81796a72bd75b03f1b1aebcf544d42d4c195f5fb))
* **selection:** rebase a document's relative links when asking in a new chat ([#571](https://github.com/digitalrelab/Starlight/issues/571)) ([0df4e9a](https://github.com/digitalrelab/Starlight/commit/0df4e9ab8353b3f14e5f6305aff646499542806f))


### Bug Fixes

* **browser:** keep folder drop targets active across the gaps between them ([#567](https://github.com/digitalrelab/Starlight/issues/567)) ([2b6622f](https://github.com/digitalrelab/Starlight/commit/2b6622f0c7a703f85a1b273667e496f79b47de14))
* **entry-actions:** copy relative paths from inside the project folder ([#583](https://github.com/digitalrelab/Starlight/issues/583)) ([ea5f68d](https://github.com/digitalrelab/Starlight/commit/ea5f68d83077cfada87b559b8bf1157a1efb04a6))
* **settings:** make project copy rows fully clickable ([#570](https://github.com/digitalrelab/Starlight/issues/570)) ([1cd9c16](https://github.com/digitalrelab/Starlight/commit/1cd9c16b5b45de523796522555c877285a5a35fe))

## [0.31.0](https://github.com/digitalrelab/Starlight/compare/v0.30.0...v0.31.0) (2026-12-02)


### Features

* **agent:** choose the folder when saving to the project ([#557](https://github.com/digitalrelab/Starlight/issues/557)) ([5b8e442](https://github.com/digitalrelab/Starlight/commit/5b8e442704f8b74ea0d9d7419756105547a67a4d))
* **agent:** copy selected text from the selection bar ([#562](https://github.com/digitalrelab/Starlight/issues/562)) ([c26608e](https://github.com/digitalrelab/Starlight/commit/c26608e9703c691fb21cc7709391371f524c57eb))
* **agent:** drop the lone Everything Else heading in the chat list ([#563](https://github.com/digitalrelab/Starlight/issues/563)) ([31d2a12](https://github.com/digitalrelab/Starlight/commit/31d2a129638caf7b10c00b849862cd3756ae7de2))
* **agent:** remember secrets for the rest of the chat ([#553](https://github.com/digitalrelab/Starlight/issues/553)) ([938084c](https://github.com/digitalrelab/Starlight/commit/938084c4cda196d6eae124056a021d83d97a7369))
* **agent:** save pages to the project ([#556](https://github.com/digitalrelab/Starlight/issues/556)) ([9195345](https://github.com/digitalrelab/Starlight/commit/9195345316a418137d98b3251322c9bb9f29f193))
* **agent:** show a chat card on hover in the sidebar ([#555](https://github.com/digitalrelab/Starlight/issues/555)) ([ad6cbab](https://github.com/digitalrelab/Starlight/commit/ad6cbab9fd39bd0e4c1e114bc0753f5900566ef8))
* **settings:** show your Starchive name and avatar ([#554](https://github.com/digitalrelab/Starlight/issues/554)) ([aec2f55](https://github.com/digitalrelab/Starlight/commit/aec2f555961d7e8d81b01f726f3828e4127e854f))
* **viewer:** show the selection bar in markdown documents ([#566](https://github.com/digitalrelab/Starlight/issues/566)) ([a121010](https://github.com/digitalrelab/Starlight/commit/a12101023a5492527956520f335833e243093397))


### Bug Fixes

* **agent:** load the project's AGENTS.md into Claude sessions ([#564](https://github.com/digitalrelab/Starlight/issues/564)) ([52aa169](https://github.com/digitalrelab/Starlight/commit/52aa169690f56f06cb01a7673a355effd6e6a2c6))
* **agent:** queue messages sent while compacting ([#561](https://github.com/digitalrelab/Starlight/issues/561)) ([131533c](https://github.com/digitalrelab/Starlight/commit/131533c9d288926c1365061680694b4f06316123))
* **agent:** slide the composer tray instead of growing it ([#565](https://github.com/digitalrelab/Starlight/issues/565)) ([03f0b1a](https://github.com/digitalrelab/Starlight/commit/03f0b1ab4725d7e1de3176c16e64fa17bb06df32))
* **settings:** keep the Starchive page steady while it loads ([#560](https://github.com/digitalrelab/Starlight/issues/560)) ([3e48356](https://github.com/digitalrelab/Starlight/commit/3e4835645444be0642f48a862bf40ef4dc3f612f))
* **starchive:** revoke the previous login when signing in again ([#559](https://github.com/digitalrelab/Starlight/issues/559)) ([b820505](https://github.com/digitalrelab/Starlight/commit/b820505b7e21ca4186ef8bc817408401a40b7937))
* **ui:** let scroll areas pass swipes along axes they don't scroll ([#550](https://github.com/digitalrelab/Starlight/issues/550)) ([0be6433](https://github.com/digitalrelab/Starlight/commit/0be64338f3705e51d61006a4d1b9191579a1d7d9))

## [0.30.0](https://github.com/digitalrelab/Starlight/compare/v0.29.0...v0.30.0) (2026-12-01)


### Features

* **app:** list a project when switching from its settings ([#543](https://github.com/digitalrelab/Starlight/issues/543)) ([c6f846b](https://github.com/digitalrelab/Starlight/commit/c6f846bd37fff2b815b3e7977fe82e389459b554))
* **app:** match projects in the command palette to the project switcher ([#540](https://github.com/digitalrelab/Starlight/issues/540)) ([4ce5134](https://github.com/digitalrelab/Starlight/commit/4ce513405e96f88abba10d117fb20e97e2137f39))
* **settings:** show how much disk space project copies use ([#541](https://github.com/digitalrelab/Starlight/issues/541)) ([753d12a](https://github.com/digitalrelab/Starlight/commit/753d12a3da4c0e729a0e33fbea1b52b1dd74a46b))
* **settings:** sign in to Starchive ([#545](https://github.com/digitalrelab/Starlight/issues/545)) ([ce6e43c](https://github.com/digitalrelab/Starlight/commit/ce6e43c4be0042e123ade6ed504065a106bd1d91))


### Bug Fixes

* **desktop:** keep each development build's project copies separate ([#546](https://github.com/digitalrelab/Starlight/issues/546)) ([d70d487](https://github.com/digitalrelab/Starlight/commit/d70d48780f4ea69d25e5a41800d0d168cd88c7de))
* **markdown:** show a table instead of a desk for the Table command ([#544](https://github.com/digitalrelab/Starlight/issues/544)) ([09e5336](https://github.com/digitalrelab/Starlight/commit/09e5336dd8697ded9a94c9a34e88c5194094faa6))
* **worktrees:** save each copy and its chat link together ([#548](https://github.com/digitalrelab/Starlight/issues/548)) ([6a1c4c8](https://github.com/digitalrelab/Starlight/commit/6a1c4c84b5fa5c620261ef8572b8f016fc9f62a3))

## [0.29.0](https://github.com/digitalrelab/Starlight/compare/v0.28.0...v0.29.0) (2026-12-01)


### Features

* **agent:** label blocked steps ([#537](https://github.com/digitalrelab/Starlight/issues/537)) ([062ec5c](https://github.com/digitalrelab/Starlight/commit/062ec5c2166498bc8b759f64c92c24190af5216f))
* **agent:** move chats out of Needs You once you've read them ([#529](https://github.com/digitalrelab/Starlight/issues/529)) ([940835e](https://github.com/digitalrelab/Starlight/commit/940835eb8c62a4def2c02c596febc87aa32f1b3f))
* **agent:** remove Mark as Unread ([#530](https://github.com/digitalrelab/Starlight/issues/530)) ([77f1192](https://github.com/digitalrelab/Starlight/commit/77f119238b8f9e524cb08a195fb83009d6a53091))
* **agent:** shimmer while GitHub checks a pull request ([#532](https://github.com/digitalrelab/Starlight/issues/532)) ([099d22b](https://github.com/digitalrelab/Starlight/commit/099d22b53ad950a082f9e9911fd802fadfd5e8d4))
* **agent:** show canceled steps as stopped ([#531](https://github.com/digitalrelab/Starlight/issues/531)) ([b99f62d](https://github.com/digitalrelab/Starlight/commit/b99f62dc3249faac0e45a10d902dcdbe11a7ea6f))
* **agent:** show declined and stopped steps ([#521](https://github.com/digitalrelab/Starlight/issues/521)) ([162bfca](https://github.com/digitalrelab/Starlight/commit/162bfca255eada9d4e07e6f0cf89fea92ce10569))
* **agent:** show subagent results first ([#525](https://github.com/digitalrelab/Starlight/issues/525)) ([d1c32af](https://github.com/digitalrelab/Starlight/commit/d1c32afa95f96d60baf0e81cb5c4861b759f0e7c))
* **agent:** show why a step failed ([#534](https://github.com/digitalrelab/Starlight/issues/534)) ([253168c](https://github.com/digitalrelab/Starlight/commit/253168cb23b87da9f924707dac72e404af83831b))
* **agent:** use the list tooltip in the sidebar ([#533](https://github.com/digitalrelab/Starlight/issues/533)) ([72ce97c](https://github.com/digitalrelab/Starlight/commit/72ce97c94f3cc0628e041dc77ab4735fc3c7afec))
* **app:** switch projects in a dialog ([#538](https://github.com/digitalrelab/Starlight/issues/538)) ([6f5dba8](https://github.com/digitalrelab/Starlight/commit/6f5dba8f774c09c2dcef514860f7e8a0574d3563))
* **git:** remove approvals for repository settings ([#520](https://github.com/digitalrelab/Starlight/issues/520)) ([75279b7](https://github.com/digitalrelab/Starlight/commit/75279b761c9ea273f3878c80f967138998d206af))
* **settings:** show how much disk space chats use ([#536](https://github.com/digitalrelab/Starlight/issues/536)) ([bf482a4](https://github.com/digitalrelab/Starlight/commit/bf482a4b47079cd344f89bcd6ba2e60fd4d737f6))
* **viewer:** use the list tooltip for file names ([#524](https://github.com/digitalrelab/Starlight/issues/524)) ([cd3de14](https://github.com/digitalrelab/Starlight/commit/cd3de14f02ebc08ca2954819111a81f73d9c2d39))


### Bug Fixes

* **agent:** close canceled approval requests ([#526](https://github.com/digitalrelab/Starlight/issues/526)) ([812adaa](https://github.com/digitalrelab/Starlight/commit/812adaae89536be055337b3c8d2411da6fd71c69))
* **agent:** stop unfinished steps when their subagent ends ([#523](https://github.com/digitalrelab/Starlight/issues/523)) ([dc8b8ac](https://github.com/digitalrelab/Starlight/commit/dc8b8ac9d0745ed107ae9be90ff6aa1c5b5d24f6))
* **ui:** ignore Enter and Space while selects close ([#527](https://github.com/digitalrelab/Starlight/issues/527)) ([05dd988](https://github.com/digitalrelab/Starlight/commit/05dd9889aa9f6dc74712888bf4ee85032674a090))

## [0.28.0](https://github.com/digitalrelab/Starlight/compare/v0.27.0...v0.28.0) (2026-12-01)


### Features

* **agent:** copy code blocks from chat messages ([#508](https://github.com/digitalrelab/Starlight/issues/508)) ([a674ea3](https://github.com/digitalrelab/Starlight/commit/a674ea3a092b15f03e1c9b4c2b48618062c78c5b))
* **agent:** copy commands from steps and approvals ([#519](https://github.com/digitalrelab/Starlight/issues/519)) ([408ba0b](https://github.com/digitalrelab/Starlight/commit/408ba0b2b121efda6a0da2b3d47e49c11b4fa4f1))
* **agent:** group reply times and show them only on hover ([#493](https://github.com/digitalrelab/Starlight/issues/493)) ([d424d02](https://github.com/digitalrelab/Starlight/commit/d424d02e2b8dc2fc11c87ecb3c5771bbd02291c8))
* **agent:** keep chats in Your Turn until you reply or mark them as done ([#500](https://github.com/digitalrelab/Starlight/issues/500)) ([73fd38a](https://github.com/digitalrelab/Starlight/commit/73fd38a68ef442a530c0617655ab1643902ba8c8))
* **agent:** match the tooltips on message times ([#494](https://github.com/digitalrelab/Starlight/issues/494)) ([4214dba](https://github.com/digitalrelab/Starlight/commit/4214dbaf40a4a80b0ab76c9d4bda216edd6c3ac1))
* **agent:** offer to open only pages meant for your browser ([#489](https://github.com/digitalrelab/Starlight/issues/489)) ([fc20336](https://github.com/digitalrelab/Starlight/commit/fc20336fc58d17fc2dc8ac92fc651efb7db19a0a))
* **agent:** show failed steps more calmly and summarize completed work ([#507](https://github.com/digitalrelab/Starlight/issues/507)) ([b945af6](https://github.com/digitalrelab/Starlight/commit/b945af636fcbecdf15cd486b56a0e57e0ca001e0))
* **agent:** show what a pull request merges before merging it ([#517](https://github.com/digitalrelab/Starlight/issues/517)) ([11242ae](https://github.com/digitalrelab/Starlight/commit/11242ae5a45f820667f6988bb0365c73412f965c))
* **agent:** show what each subagent is doing ([#512](https://github.com/digitalrelab/Starlight/issues/512)) ([ec89ce3](https://github.com/digitalrelab/Starlight/commit/ec89ce36377b4745c51b7a51fc7eab816068f77d))
* **agent:** shrink finished subagent rows smoothly ([#518](https://github.com/digitalrelab/Starlight/issues/518)) ([1e364b3](https://github.com/digitalrelab/Starlight/commit/1e364b3913a50f8addf4887cfa22b99fb056ffc7))
* **app:** ignore accents when searching names ([#506](https://github.com/digitalrelab/Starlight/issues/506)) ([97153db](https://github.com/digitalrelab/Starlight/commit/97153db5f1029d5049da254b11e59be1a9cdbe7f))
* **git:** replace the Git settings prompt with an option in Settings ([#498](https://github.com/digitalrelab/Starlight/issues/498)) ([4499afb](https://github.com/digitalrelab/Starlight/commit/4499afb415e9e7bf6a89cc41f81e0b8cc293c6e4))
* **projects:** check a new project before creating it ([#505](https://github.com/digitalrelab/Starlight/issues/505)) ([845833f](https://github.com/digitalrelab/Starlight/commit/845833f2f4b54091fc89fc0b00e01bd22d97ecd0))
* **projects:** use one folder per project ([#496](https://github.com/digitalrelab/Starlight/issues/496)) ([88c3640](https://github.com/digitalrelab/Starlight/commit/88c3640cd7d919a86bb3d5ca66aae41d78b82831))
* **ui:** show calm tooltips in file lists ([#509](https://github.com/digitalrelab/Starlight/issues/509)) ([d5241b0](https://github.com/digitalrelab/Starlight/commit/d5241b018b9b4ae56a6435195fc4a18591e83473))
* **ui:** show cut-off text in the app's tooltips ([#503](https://github.com/digitalrelab/Starlight/issues/503)) ([972ee5d](https://github.com/digitalrelab/Starlight/commit/972ee5d1d5733fd36a810a60fbe955cc42cbcfde))
* **ui:** show more details in the app's tooltips ([#497](https://github.com/digitalrelab/Starlight/issues/497)) ([2451e76](https://github.com/digitalrelab/Starlight/commit/2451e76c7866052636b383bd6b54f6d5f43a4ea1))
* **usage:** check usage in a dialog from agent and chat pages ([#488](https://github.com/digitalrelab/Starlight/issues/488)) ([2de2d9f](https://github.com/digitalrelab/Starlight/commit/2de2d9fc7dffaab152004c9df1873bbd40993faf))


### Bug Fixes

* **agent:** always place the selection toolbar by visible content ([#514](https://github.com/digitalrelab/Starlight/issues/514)) ([17ccb35](https://github.com/digitalrelab/Starlight/commit/17ccb3552d3135b256db7b3008e79fcd97b60a07))
* **agent:** hide the fresh context offer while editing a message ([#504](https://github.com/digitalrelab/Starlight/issues/504)) ([8841587](https://github.com/digitalrelab/Starlight/commit/88415877744acb4f4913589a0b4fce84ebab253b))
* **agent:** keep showing a failed merge as merging until its status refreshes ([#495](https://github.com/digitalrelab/Starlight/issues/495)) ([283f03d](https://github.com/digitalrelab/Starlight/commit/283f03dfff53efd5e4f0e78f48aed2fca59df771))
* **agent:** make the confirmation for deleting messages clearer ([#510](https://github.com/digitalrelab/Starlight/issues/510)) ([ab43ee0](https://github.com/digitalrelab/Starlight/commit/ab43ee00b44f605b1e13fa2f0dcc8c76ca028768))
* **agent:** place the selection toolbar by selected content ([#511](https://github.com/digitalrelab/Starlight/issues/511)) ([8ef9b14](https://github.com/digitalrelab/Starlight/commit/8ef9b14c197f78e5e0c776d3ec44f3b461d3158a))
* **agent:** shorten the descriptions of the queue setting ([#499](https://github.com/digitalrelab/Starlight/issues/499)) ([223a92d](https://github.com/digitalrelab/Starlight/commit/223a92d61b05d8e49811304590dee356edc73d94))
* **agent:** show the edit warning above the message box ([#502](https://github.com/digitalrelab/Starlight/issues/502)) ([d666a0d](https://github.com/digitalrelab/Starlight/commit/d666a0db44b371a839f0f842af75a6936378e440))
* **agent:** show when a pull request is merging in the sidebar ([#490](https://github.com/digitalrelab/Starlight/issues/490)) ([a610acb](https://github.com/digitalrelab/Starlight/commit/a610acb3237f423d2119ff44b089a65a1947c283))
* **projects:** hide a project and its chats as soon as it's deleted ([#501](https://github.com/digitalrelab/Starlight/issues/501)) ([962fd35](https://github.com/digitalrelab/Starlight/commit/962fd350a4da36c9576a5010b4b5b1194cc313f7))
* **references:** ignore accents when searching for chats to mention ([#513](https://github.com/digitalrelab/Starlight/issues/513)) ([d8f7c1d](https://github.com/digitalrelab/Starlight/commit/d8f7c1dc8cef2348dfac967d75819c563342c060))
* **ui:** ignore Enter and Space while dialogs close ([#515](https://github.com/digitalrelab/Starlight/issues/515)) ([25b26af](https://github.com/digitalrelab/Starlight/commit/25b26af0f1dab3623890119945bd18c59ca94804))
* **ui:** stop shortcuts from working behind dialogs and viewers ([#492](https://github.com/digitalrelab/Starlight/issues/492)) ([f7c7055](https://github.com/digitalrelab/Starlight/commit/f7c7055c80c81723ddd6ffe3163196bde2a2a638))


### Performance Improvements

* **ui:** use one tooltip per list ([#516](https://github.com/digitalrelab/Starlight/issues/516)) ([f1ffc0b](https://github.com/digitalrelab/Starlight/commit/f1ffc0b299dabda6f85162267a932df4c32d0fa7))

## [0.27.0](https://github.com/digitalrelab/Starlight/compare/v0.26.0...v0.27.0) (2026-12-01)


### Features

* **agent:** offer to compact big Codex chats after a long break ([#475](https://github.com/digitalrelab/Starlight/issues/475)) ([0f799d0](https://github.com/digitalrelab/Starlight/commit/0f799d0046a44e84940eb398ba5e6f57ba576474))
* **agent:** show how long each step and thought takes ([#473](https://github.com/digitalrelab/Starlight/issues/473)) ([604b7b4](https://github.com/digitalrelab/Starlight/commit/604b7b4209a9c440fb629127252ce579ca58cb0d))
* **agent:** show how much compacting reduced the context ([#472](https://github.com/digitalrelab/Starlight/issues/472)) ([4a22264](https://github.com/digitalrelab/Starlight/commit/4a222646c5b9b5a24bd3465b54eca44aab234795))
* **agent:** show message times and how long each turn took ([#469](https://github.com/digitalrelab/Starlight/issues/469)) ([32e2a91](https://github.com/digitalrelab/Starlight/commit/32e2a918196b216dc124bd0a238807e39a5ba525))
* **agent:** show the context size when offering to compact ([#471](https://github.com/digitalrelab/Starlight/issues/471)) ([7fe29b0](https://github.com/digitalrelab/Starlight/commit/7fe29b00fa4deb63c5c3033763df550f6dc653a8))
* **app:** put projects that need you first in the picker and command palette ([#487](https://github.com/digitalrelab/Starlight/issues/487)) ([79531c7](https://github.com/digitalrelab/Starlight/commit/79531c7f6957a2273cf760881fdbd630a3674d3a))
* **app:** show chats that need you first in the command palette ([#477](https://github.com/digitalrelab/Starlight/issues/477)) ([2cf7a47](https://github.com/digitalrelab/Starlight/commit/2cf7a471c13bccd33fd61da70e14b44dc6e19b07))
* **settings:** manage projects on their own page ([#480](https://github.com/digitalrelab/Starlight/issues/480)) ([10ef658](https://github.com/digitalrelab/Starlight/commit/10ef6581b4c3f4540aa5d412103eb72cbcaa3f6e))


### Bug Fixes

* **agent:** close Claude Code when stopped while opening ([#483](https://github.com/digitalrelab/Starlight/issues/483)) ([8a7f7f2](https://github.com/digitalrelab/Starlight/commit/8a7f7f2943af6a60cc1670e0cef710ec8f795aa9))
* **agent:** keep the copy menu from shifting ([#476](https://github.com/digitalrelab/Starlight/issues/476)) ([a24a362](https://github.com/digitalrelab/Starlight/commit/a24a36238d59036853266315bb26d1e845451d87))
* **agent:** offer to compact Claude chats based on their context limit ([#481](https://github.com/digitalrelab/Starlight/issues/481)) ([1b8d691](https://github.com/digitalrelab/Starlight/commit/1b8d691f62222613243974bb7d9a55b4b2c52ca3))
* **agent:** shimmer the merge button instead of showing a spinner ([#474](https://github.com/digitalrelab/Starlight/issues/474)) ([7467f39](https://github.com/digitalrelab/Starlight/commit/7467f391e5a9cedb49c57ac6479affb1a96cb0e1))
* **agent:** show pull requests as ready only when they can be merged ([#484](https://github.com/digitalrelab/Starlight/issues/484)) ([8d5d924](https://github.com/digitalrelab/Starlight/commit/8d5d9249c2e54c8962cea12e7c8f25df003a0d23))
* **ui:** keep the name field open when renaming from a context menu ([#482](https://github.com/digitalrelab/Starlight/issues/482)) ([ab4612c](https://github.com/digitalrelab/Starlight/commit/ab4612ce363dc13bf210cd36017c16c8e121d580))


### Performance Improvements

* **agent:** send only whether a chat's changes are committed ([#485](https://github.com/digitalrelab/Starlight/issues/485)) ([67aba32](https://github.com/digitalrelab/Starlight/commit/67aba329cf83ed6e5a9bcfeb812a4de4d3d40bbc))
* **agent:** skip opening Claude Code after Stop ([#486](https://github.com/digitalrelab/Starlight/issues/486)) ([7916307](https://github.com/digitalrelab/Starlight/commit/79163077294998d7a72c5f43bb40179cde0a79dd))

## [0.26.0](https://github.com/digitalrelab/Starlight/compare/v0.25.0...v0.26.0) (2026-12-01)


### Features

* **agent:** collapse each thought to one line ([#467](https://github.com/digitalrelab/Starlight/issues/467)) ([6499ae5](https://github.com/digitalrelab/Starlight/commit/6499ae5fa821084730e6ddb6cd4fa17675d19ab5))
* **agent:** merge ready pull requests from the chat panel ([#465](https://github.com/digitalrelab/Starlight/issues/465)) ([9cfabc8](https://github.com/digitalrelab/Starlight/commit/9cfabc893d8155ea1daeed55a0f1f2fdbcef9369))
* **agent:** show drafts first in the sidebar ([#466](https://github.com/digitalrelab/Starlight/issues/466)) ([5992875](https://github.com/digitalrelab/Starlight/commit/59928754b0513bacbb81a0ef116e6ead83521d4d))
* **agent:** switch projects from the new chat screen ([#454](https://github.com/digitalrelab/Starlight/issues/454)) ([f20043d](https://github.com/digitalrelab/Starlight/commit/f20043d7ad1cbe93d9942a9ad73d038f2527e1e7))
* **agent:** turn on subagents for Codex ([#464](https://github.com/digitalrelab/Starlight/issues/464)) ([afebfd6](https://github.com/digitalrelab/Starlight/commit/afebfd6a698f7a5eaaa7e5778161fd503a47d9fa))
* **host:** log failed PATH lookups ([#458](https://github.com/digitalrelab/Starlight/issues/458)) ([65e0366](https://github.com/digitalrelab/Starlight/commit/65e0366a663b5918335b25b260d0b9cd1150a12c))


### Bug Fixes

* **agent:** keep a reopened chat from sliding as it updates ([#463](https://github.com/digitalrelab/Starlight/issues/463)) ([e344b62](https://github.com/digitalrelab/Starlight/commit/e344b62a2661f8a337c14a62e242d7d77bb4e572))
* **agent:** remove the empty folders Claude's sandbox leaves in projects ([#468](https://github.com/digitalrelab/Starlight/issues/468)) ([194e1c7](https://github.com/digitalrelab/Starlight/commit/194e1c72254c4244fef9f6e88ef9030379b86ddd))
* **browser:** let core choose names for untitled files ([#462](https://github.com/digitalrelab/Starlight/issues/462)) ([ced6fb5](https://github.com/digitalrelab/Starlight/commit/ced6fb58318361ef06b57ded3706781be492f235))
* **host:** stop waiting for tool searches after 10 seconds ([#460](https://github.com/digitalrelab/Starlight/issues/460)) ([4040657](https://github.com/digitalrelab/Starlight/commit/4040657931e9b743f1c1d3d4f8747daf4626f41c))
* **viewer:** keep the editor from resetting when a file gets its ID ([#461](https://github.com/digitalrelab/Starlight/issues/461)) ([d6a9aae](https://github.com/digitalrelab/Starlight/commit/d6a9aaedf3924d587cbd7df1e9305ac06ef0f8cd))


### Performance Improvements

* **agent:** load the new chat page when the create palette opens ([#457](https://github.com/digitalrelab/Starlight/issues/457)) ([c784ba9](https://github.com/digitalrelab/Starlight/commit/c784ba94292dd30f0ba80e1f0f4d61974b8e7ab0))

## [0.25.0](https://github.com/digitalrelab/Starlight/compare/v0.24.0...v0.25.0) (2026-12-01)


### Features

* **agent:** copy messages and paste them with their images ([#435](https://github.com/digitalrelab/Starlight/issues/435)) ([aa5c6a9](https://github.com/digitalrelab/Starlight/commit/aa5c6a9e121ee44525f7a30a6c9a05ec2fe882e1))
* **agent:** edit a sent message, or delete from it ([#379](https://github.com/digitalrelab/Starlight/issues/379)) ([ec59aed](https://github.com/digitalrelab/Starlight/commit/ec59aed253b53bd3c91a68544c9b7e0875b46006))
* **agent:** float short errors above the message box and tidy the tray ([#430](https://github.com/digitalrelab/Starlight/issues/430)) ([fe185ce](https://github.com/digitalrelab/Starlight/commit/fe185ce24d6feccad46b14fc66461cc8e0e548d1))
* **agent:** offer to compact big Claude chats after a long break ([#445](https://github.com/digitalrelab/Starlight/issues/445)) ([d42a54e](https://github.com/digitalrelab/Starlight/commit/d42a54e6ce9acfe29434204e07d6493419c1843c))
* **agent:** show subagents in the side panel and chat ([#437](https://github.com/digitalrelab/Starlight/issues/437)) ([b6a73b3](https://github.com/digitalrelab/Starlight/commit/b6a73b3ee9e23b203706f192faa81f06614d551f))
* **agent:** track and stop Codex subagents ([#456](https://github.com/digitalrelab/Starlight/issues/456)) ([9079403](https://github.com/digitalrelab/Starlight/commit/907940356bdb76383224aa902e2cda82b77ebf93))
* **agent:** turn on subagents for Claude Code ([#444](https://github.com/digitalrelab/Starlight/issues/444)) ([4178138](https://github.com/digitalrelab/Starlight/commit/4178138d117931322c1e9d8893416aaa4adfd384))
* **app:** let agents finish before restarting or quitting ([#436](https://github.com/digitalrelab/Starlight/issues/436)) ([fa6d1a2](https://github.com/digitalrelab/Starlight/commit/fa6d1a22626db3651caa0f71a1179f1f8b87cf84))
* **favorites:** ask the agent about favorite files and folders ([#403](https://github.com/digitalrelab/Starlight/issues/403)) ([5ae4a4d](https://github.com/digitalrelab/Starlight/commit/5ae4a4d597407cdc4b05506afc4bbbdbfb092429))
* **viewer:** open files over the current page and return to it on close ([#446](https://github.com/digitalrelab/Starlight/issues/446)) ([2827a17](https://github.com/digitalrelab/Starlight/commit/2827a170c8e21c5b5b34992e6e6bf938c753e7c2))
* **viewer:** open new files over the current page ([#455](https://github.com/digitalrelab/Starlight/issues/455)) ([be5eb78](https://github.com/digitalrelab/Starlight/commit/be5eb789e3d47ed71961e87ca071038f87d720f9))
* **viewer:** paste messages with their images into documents ([#439](https://github.com/digitalrelab/Starlight/issues/439)) ([ad46580](https://github.com/digitalrelab/Starlight/commit/ad4658016136bf0b1dd63924d6632634ce49787b))


### Bug Fixes

* **agent:** give agents the user's shell PATH ([#447](https://github.com/digitalrelab/Starlight/issues/447)) ([d41604b](https://github.com/digitalrelab/Starlight/commit/d41604b8a3c89de1217cdda6a8d36540fdeeba05))
* **agent:** keep the chat from sliding when it opens ([#451](https://github.com/digitalrelab/Starlight/issues/451)) ([b66bf7a](https://github.com/digitalrelab/Starlight/commit/b66bf7a525714ac8b8d84cd06e537a53eaa117ca))
* **agent:** label messages cut off in linked chats ([#441](https://github.com/digitalrelab/Starlight/issues/441)) ([d90e401](https://github.com/digitalrelab/Starlight/commit/d90e401eb3415d0b69d44a3309d1c68049264449))
* **agent:** run every agent command with the user's shell PATH ([#452](https://github.com/digitalrelab/Starlight/issues/452)) ([e0283e7](https://github.com/digitalrelab/Starlight/commit/e0283e7979b9955bed0589b554059cfa0af585bd))
* **agent:** wait for Codex's previous server to stop before resuming chats ([#443](https://github.com/digitalrelab/Starlight/issues/443)) ([19a6363](https://github.com/digitalrelab/Starlight/commit/19a63636b0210d20dfe0e35fb69a4149814a9e65))
* **app:** keep the page visible while the next one loads ([#450](https://github.com/digitalrelab/Starlight/issues/450)) ([75dc318](https://github.com/digitalrelab/Starlight/commit/75dc318a1349a8e0a88b6e03cc72f296f1ccc53a))
* **app:** keep the sidebar visible while a page waits for data ([#453](https://github.com/digitalrelab/Starlight/issues/453)) ([9b11704](https://github.com/digitalrelab/Starlight/commit/9b1170499b86b920e7195e9512336f5b2aa07057))
* **app:** prevent accidental link and image drags ([#440](https://github.com/digitalrelab/Starlight/issues/440)) ([57e9d70](https://github.com/digitalrelab/Starlight/commit/57e9d7098dce3d1d152d53f2ff4e50576eae7b81))
* **markdown:** keep a selected mention when Enter is pressed far away from it ([#442](https://github.com/digitalrelab/Starlight/issues/442)) ([858cbb5](https://github.com/digitalrelab/Starlight/commit/858cbb586e02e10edd18fc62e8b59a3634430866))

## [0.24.0](https://github.com/digitalrelab/Starlight/compare/v0.23.0...v0.24.0) (2026-11-30)


### Features

* **agent:** ask about selected chat text in a new chat ([#420](https://github.com/digitalrelab/Starlight/issues/420)) ([54bb769](https://github.com/digitalrelab/Starlight/commit/54bb76962c6da6c8b9576c1d165ed0636ac4f725))
* **agent:** compare a chat's changes with its open pull request's target ([#423](https://github.com/digitalrelab/Starlight/issues/423)) ([ff040ed](https://github.com/digitalrelab/Starlight/commit/ff040ed196ad994ae634935d73ca356260a359ea))
* **agent:** continue a chat with fresh context when it's full ([#424](https://github.com/digitalrelab/Starlight/issues/424)) ([c98e2c2](https://github.com/digitalrelab/Starlight/commit/c98e2c2dd0f8e0b3db56fd47102aedd3230f8f28))
* **agent:** control what subagents can do ([#419](https://github.com/digitalrelab/Starlight/issues/419)) ([aa64912](https://github.com/digitalrelab/Starlight/commit/aa6491248e9b6ac9123ac69bf5401d9768945b29))
* **agent:** let agents look up a chat's messages and images ([#410](https://github.com/digitalrelab/Starlight/issues/410)) ([08b4f6e](https://github.com/digitalrelab/Starlight/commit/08b4f6e20340dbb9244fe8f8b70e902c9467d043))
* **agent:** let agents read linked chats ([#428](https://github.com/digitalrelab/Starlight/issues/428)) ([116638e](https://github.com/digitalrelab/Starlight/commit/116638e0a30cb135e4b97eb2a57aa353f07a89f1))
* **agent:** let agents view images in linked chats ([#434](https://github.com/digitalrelab/Starlight/issues/434)) ([6d7d18e](https://github.com/digitalrelab/Starlight/commit/6d7d18ea18576e21286b3e848787fd8633372115))
* **agent:** record files edited by subagents ([#413](https://github.com/digitalrelab/Starlight/issues/413)) ([ad4a006](https://github.com/digitalrelab/Starlight/commit/ad4a0061a4a57c34ed9b581b69efde412096225b))
* **agent:** recover when a chat's context overflows ([#406](https://github.com/digitalrelab/Starlight/issues/406)) ([a4bce10](https://github.com/digitalrelab/Starlight/commit/a4bce103ccbe448886cabfef2a587ed80244ae11))
* **agent:** remember where new chats start in each project ([#411](https://github.com/digitalrelab/Starlight/issues/411)) ([1bcb88a](https://github.com/digitalrelab/Starlight/commit/1bcb88a4859a27eef52506db1c7d2ec49d73b5aa))
* **agent:** save subagent reports, times and types ([#431](https://github.com/digitalrelab/Starlight/issues/431)) ([17dee80](https://github.com/digitalrelab/Starlight/commit/17dee8020b3ec547dde1beaa1c9d09b30adee162))
* **agent:** track which subagent started each step ([#405](https://github.com/digitalrelab/Starlight/issues/405)) ([25ab443](https://github.com/digitalrelab/Starlight/commit/25ab443608be29884f51c5a67b1eaff88f2262ea))
* **markdown:** show a selected mention's card with Enter ([#412](https://github.com/digitalrelab/Starlight/issues/412)) ([51cd829](https://github.com/digitalrelab/Starlight/commit/51cd829dd55eb440ee71cf873fc93f8ecd42fe1d))
* **markdown:** show relative links in documents as mentions ([#404](https://github.com/digitalrelab/Starlight/issues/404)) ([83c9c54](https://github.com/digitalrelab/Starlight/commit/83c9c5415acfce73e7ea4bd223b832bfe9e68359))
* **markdown:** use mention cards from the keyboard ([#426](https://github.com/digitalrelab/Starlight/issues/426)) ([43275b8](https://github.com/digitalrelab/Starlight/commit/43275b8cb2869a0f0280302a41124b97dbfaa1aa))
* **notes:** choose where each project saves notes ([#427](https://github.com/digitalrelab/Starlight/issues/427)) ([49378c9](https://github.com/digitalrelab/Starlight/commit/49378c9bade398ce6fadad2e633e038923be7d1b))


### Bug Fixes

* **agent:** compare with an open pull request's merge base ([#429](https://github.com/digitalrelab/Starlight/issues/429)) ([fcb1868](https://github.com/digitalrelab/Starlight/commit/fcb1868dc0f341e88e6eb03718419af24d6237cf))
* **agent:** count work merged into the default branch as landed ([#417](https://github.com/digitalrelab/Starlight/issues/417)) ([acf4706](https://github.com/digitalrelab/Starlight/commit/acf470600a4f59f3c025eec2e4ff726d675a7284))
* **agent:** keep image references when you leave a chat ([#416](https://github.com/digitalrelab/Starlight/issues/416)) ([2e578ae](https://github.com/digitalrelab/Starlight/commit/2e578ae4a4efa4ea6992fcf8f45dbf3374575585))
* **agent:** leave merged work out of a chat's changes ([#414](https://github.com/digitalrelab/Starlight/issues/414)) ([ee87b9b](https://github.com/digitalrelab/Starlight/commit/ee87b9b1469cadaa225778d9e423f6371ab61a70))
* **agent:** send a draft's messages one at a time after you return to its chat ([#432](https://github.com/digitalrelab/Starlight/issues/432)) ([16a0f01](https://github.com/digitalrelab/Starlight/commit/16a0f01f3cc4927e4c6e152bf2d895015678b5dc))
* **agent:** show errors that happen after you leave a chat ([#425](https://github.com/digitalrelab/Starlight/issues/425)) ([d8f9a0f](https://github.com/digitalrelab/Starlight/commit/d8f9a0f6385bf478a66e852163a761d88d5df831))
* **agent:** wait for a draft's images after you return to its chat ([#421](https://github.com/digitalrelab/Starlight/issues/421)) ([7980e81](https://github.com/digitalrelab/Starlight/commit/7980e81231dc39dfeaf99b29332603f7496f2906))
* **host:** confirm processes stop and make path checks platform-neutral ([#409](https://github.com/digitalrelab/Starlight/issues/409)) ([2e148ef](https://github.com/digitalrelab/Starlight/commit/2e148ef4a45e5fcf078dc447ea2ecd631dc40e1d))
* **host:** confirm processes stop before moving on ([#433](https://github.com/digitalrelab/Starlight/issues/433)) ([4170f23](https://github.com/digitalrelab/Starlight/commit/4170f23b3ae30ce3fdecdfd2e8661712466f8d81))
* **ui:** keep collapsibles smooth when their content changes size ([#415](https://github.com/digitalrelab/Starlight/issues/415)) ([5ce1c0f](https://github.com/digitalrelab/Starlight/commit/5ce1c0fb7dc1282deb6b9321c8f5f9d25239c727))

## [0.23.0](https://github.com/digitalrelab/Starlight/compare/v0.22.0...v0.23.0) (2026-11-30)


### Features

* **agent:** choose where new chats start and keep the choice in drafts ([#389](https://github.com/digitalrelab/Starlight/issues/389)) ([85e3668](https://github.com/digitalrelab/Starlight/commit/85e366898e7ef39f90dda30108dd698bd57c6147))
* **agent:** group chats by what needs attention ([#390](https://github.com/digitalrelab/Starlight/issues/390)) ([583714b](https://github.com/digitalrelab/Starlight/commit/583714bc11bafaff90e3adb8bc20d1b75b9c8077))
* **agent:** quote selected chat text or save it as a note ([#384](https://github.com/digitalrelab/Starlight/issues/384)) ([25b2e21](https://github.com/digitalrelab/Starlight/commit/25b2e2184792720e76a3de8b3718c7ab401d1fad))
* **agent:** remove the add images button from the composer ([#394](https://github.com/digitalrelab/Starlight/issues/394)) ([1c909c7](https://github.com/digitalrelab/Starlight/commit/1c909c7decfc1307dea5ae84bd9769d787242767))
* **agent:** review a chat's changes in a live diff viewer ([#398](https://github.com/digitalrelab/Starlight/issues/398)) ([c6b14ff](https://github.com/digitalrelab/Starlight/commit/c6b14ffa8c12b503fb41e3e8ebe448054565cecb))
* **markdown:** open a mention with Enter while its card is showing ([#402](https://github.com/digitalrelab/Starlight/issues/402)) ([f14374a](https://github.com/digitalrelab/Starlight/commit/f14374a79d627f2e3ccc1ba1763c9f0c92e4c092))
* **markdown:** show a card with actions when clicking a mention in documents ([#391](https://github.com/digitalrelab/Starlight/issues/391)) ([4232e5e](https://github.com/digitalrelab/Starlight/commit/4232e5ef1148d04e48d5970ff20ad5fdef4b4fe1))


### Bug Fixes

* **agent:** keep image references when text returns to the composer ([#401](https://github.com/digitalrelab/Starlight/issues/401)) ([af6c732](https://github.com/digitalrelab/Starlight/commit/af6c732f72798ea45607628fa950592b6e579c7c))
* **agent:** keep the chat panel steady as servers start and stop ([#400](https://github.com/digitalrelab/Starlight/issues/400)) ([4f5deaa](https://github.com/digitalrelab/Starlight/commit/4f5deaa5667a18bf2221c38b08c633e6691f31b6))
* **agent:** refresh pull requests when allowed Git settings change ([#399](https://github.com/digitalrelab/Starlight/issues/399)) ([2acf574](https://github.com/digitalrelab/Starlight/commit/2acf574fb1ca4e9d357b9e254dd4bc0ba67aa513))
* **agent:** show an error when a separate copy's folder is missing ([#396](https://github.com/digitalrelab/Starlight/issues/396)) ([6e96f55](https://github.com/digitalrelab/Starlight/commit/6e96f55c3345f30b91c917f93e73cfc34aaaa793))
* **agent:** update the new chat picker when Git settings are no longer allowed ([#397](https://github.com/digitalrelab/Starlight/issues/397)) ([08be43b](https://github.com/digitalrelab/Starlight/commit/08be43b4511d32946a189f174df595c4c72cb832))


### Performance Improvements

* speed up ignored-folder checks and thumbnail queueing ([#393](https://github.com/digitalrelab/Starlight/issues/393)) ([6243add](https://github.com/digitalrelab/Starlight/commit/6243addcbf95e3f8e0dd0ca5a7d71f18eecb3653))

## [0.22.0](https://github.com/digitalrelab/Starlight/compare/v0.21.0...v0.22.0) (2026-11-30)


### Features

* **agent:** ask about files from their menu and group long lists of mentions ([#371](https://github.com/digitalrelab/Starlight/issues/371)) ([15793f8](https://github.com/digitalrelab/Starlight/commit/15793f8248aeb649d7c46b6c094669da35bcd23c))
* **agent:** keep separate copies' branches current in the sidebar ([#356](https://github.com/digitalrelab/Starlight/issues/356)) ([5a1ffb9](https://github.com/digitalrelab/Starlight/commit/5a1ffb92d869ea37529e3246be54b0b941178c90))
* **agent:** let agents edit pages without rewriting them ([#385](https://github.com/digitalrelab/Starlight/issues/385)) ([a9359a7](https://github.com/digitalrelab/Starlight/commit/a9359a75fdcf4d344eced326c181449ad99cfea9))
* **agent:** let agents run servers and background tasks you can see and stop ([#351](https://github.com/digitalrelab/Starlight/issues/351)) ([3cf37ea](https://github.com/digitalrelab/Starlight/commit/3cf37ead6949c72feea4b66bc6982909a271eed9))
* **agent:** shorten long lists of mentions in chat names ([#386](https://github.com/digitalrelab/Starlight/issues/386)) ([215b633](https://github.com/digitalrelab/Starlight/commit/215b633c667bce67b3b11b7414a30a694a2ccd88))
* **agent:** show interactive pages in chats ([#373](https://github.com/digitalrelab/Starlight/issues/373)) ([c9e0666](https://github.com/digitalrelab/Starlight/commit/c9e06667008d10dc7cca2c46e47cb60e97c95ee9))
* **agent:** show open pull requests from a chat's recent branches ([#380](https://github.com/digitalrelab/Starlight/issues/380)) ([4d3fdf3](https://github.com/digitalrelab/Starlight/commit/4d3fdf30869991208eb05209f25c6707944eb916))
* **agent:** show pull requests on chats in the sidebar ([#358](https://github.com/digitalrelab/Starlight/issues/358)) ([411df03](https://github.com/digitalrelab/Starlight/commit/411df0359d4328953e052224d28609164710445e))
* **agent:** show the branch's pull request in open chats ([#375](https://github.com/digitalrelab/Starlight/issues/375)) ([dc55ca1](https://github.com/digitalrelab/Starlight/commit/dc55ca122963f20e328b07bd6c80599d4d8637a1))
* **agent:** show where each chat works in the sidebar ([#353](https://github.com/digitalrelab/Starlight/issues/353)) ([41a8b73](https://github.com/digitalrelab/Starlight/commit/41a8b73df7cdea7b637fb457eebf5569168dbeb4))
* **desktop:** extend the interface size up to 200% ([#363](https://github.com/digitalrelab/Starlight/issues/363)) ([8eb8540](https://github.com/digitalrelab/Starlight/commit/8eb8540c3ac5057cfa9c4a5b0192e84c50e51e44))
* **markdown:** follow inline code URLs in the editor ([#369](https://github.com/digitalrelab/Starlight/issues/369)) ([33a04a7](https://github.com/digitalrelab/Starlight/commit/33a04a7925fd1c55cf1c1e07bab092afa8065725))
* **markdown:** link inline code that is entirely a URL ([#364](https://github.com/digitalrelab/Starlight/issues/364)) ([ec5177c](https://github.com/digitalrelab/Starlight/commit/ec5177ca37f8ca210797c3ec52224ed7c849d668))
* **viewer:** add a file actions menu to the header ([#378](https://github.com/digitalrelab/Starlight/issues/378)) ([0877ca5](https://github.com/digitalrelab/Starlight/commit/0877ca5e60b83c544d59e69975b37cda6d415e22))
* **viewer:** drop files into Markdown documents ([#377](https://github.com/digitalrelab/Starlight/issues/377)) ([cffb5e7](https://github.com/digitalrelab/Starlight/commit/cffb5e7e261ea94acd96213d3faa1f85405e9323))
* **viewer:** paste images into Markdown documents ([#374](https://github.com/digitalrelab/Starlight/issues/374)) ([d6d8c91](https://github.com/digitalrelab/Starlight/commit/d6d8c9120cd1e9c35bc8927e7eed5d76b1506daf))
* **viewer:** show copy progress and keep unfinished copies from looking complete ([#381](https://github.com/digitalrelab/Starlight/issues/381)) ([dd99ffc](https://github.com/digitalrelab/Starlight/commit/dd99ffc0940b54732b6ecbd84df9a53efcbb0a66))


### Bug Fixes

* **agent:** keep the request when naming chats with many mentions ([#387](https://github.com/digitalrelab/Starlight/issues/387)) ([dd673a8](https://github.com/digitalrelab/Starlight/commit/dd673a8431433f584e5011c8652c64c186dbeee4))
* **app:** extend the selection from the first item after Select All ([#361](https://github.com/digitalrelab/Starlight/issues/361)) ([8fed54e](https://github.com/digitalrelab/Starlight/commit/8fed54ec4b8d3584ab4530488b6decc94b29a297))
* **files:** clear unsaved edits when their files are trashed ([#382](https://github.com/digitalrelab/Starlight/issues/382)) ([c157efb](https://github.com/digitalrelab/Starlight/commit/c157efb8f0c3ad8d5b1b770d57db3b2f3940f999))
* **markdown:** link plain URLs whose host has no dot ([#362](https://github.com/digitalrelab/Starlight/issues/362)) ([22ea799](https://github.com/digitalrelab/Starlight/commit/22ea799167367d9a4e5458d0d2df5222bf5e57f6))
* **markdown:** make list numbers and bullets easier to read ([#376](https://github.com/digitalrelab/Starlight/issues/376)) ([bd8bf0c](https://github.com/digitalrelab/Starlight/commit/bd8bf0c4b004883290e00ce7aa76bdf52c655bb1))
* **markdown:** use one rule for all plain web URLs ([#367](https://github.com/digitalrelab/Starlight/issues/367)) ([edf40d3](https://github.com/digitalrelab/Starlight/commit/edf40d3c90448504bdfd12579fdbc3aeed56f78c))
* **ui:** give card titles and contents one shared spacing ([#370](https://github.com/digitalrelab/Starlight/issues/370)) ([ce56c42](https://github.com/digitalrelab/Starlight/commit/ce56c42cddb0bdf1b1ba434e382552e08806b79d))
* **ui:** keep background toasts open until the window has focus ([#357](https://github.com/digitalrelab/Starlight/issues/357)) ([7f585b4](https://github.com/digitalrelab/Starlight/commit/7f585b45a576cc496957f1208c8c037a5f9dff3a))
* **ui:** make code easier to read ([#383](https://github.com/digitalrelab/Starlight/issues/383)) ([88ba6d1](https://github.com/digitalrelab/Starlight/commit/88ba6d1c8918f421084acd6f55b0a7fae787dbc6))
* **ui:** stop ResizeObserver loop errors in chats and diffs ([#372](https://github.com/digitalrelab/Starlight/issues/372)) ([c522b61](https://github.com/digitalrelab/Starlight/commit/c522b610efcf07774b51ea7c6b04f2cc397fdce0))
* **viewer:** center the file name and keep it still when the unsaved dot appears ([#366](https://github.com/digitalrelab/Starlight/issues/366)) ([8b042a2](https://github.com/digitalrelab/Starlight/commit/8b042a25e568398c5d49c0630aaae87fcd1ec389))
* **viewer:** return focus to the viewer after renaming a file ([#360](https://github.com/digitalrelab/Starlight/issues/360)) ([e778a0c](https://github.com/digitalrelab/Starlight/commit/e778a0c218f2f09b961870006b168f6745a7d865))


### Performance Improvements

* **agent:** load tools only when they're needed ([#355](https://github.com/digitalrelab/Starlight/issues/355)) ([4c7e8e2](https://github.com/digitalrelab/Starlight/commit/4c7e8e24e69c54e2dc454a27e73da7063ff60c8f))
* **agent:** remember Cloudflare checks between commands ([#349](https://github.com/digitalrelab/Starlight/issues/349)) ([29c92c1](https://github.com/digitalrelab/Starlight/commit/29c92c17014150eecbb071e13530765084f7a6ac))
* **agent:** shorten tool descriptions agents always load ([#359](https://github.com/digitalrelab/Starlight/issues/359)) ([d7f9449](https://github.com/digitalrelab/Starlight/commit/d7f94496c6d5c4d4aa37990cb932b993aec92720))
* **markdown:** avoid rescanning text for each plain URL ([#368](https://github.com/digitalrelab/Starlight/issues/368)) ([10a7400](https://github.com/digitalrelab/Starlight/commit/10a7400605e2aed0f2cd6619a02096d00fe5c2ba))

## [0.21.0](https://github.com/digitalrelab/Starlight/compare/v0.20.0...v0.21.0) (2026-11-30)


### Features

* **agent:** accept files dropped anywhere in a chat ([#330](https://github.com/digitalrelab/Starlight/issues/330)) ([6042943](https://github.com/digitalrelab/Starlight/commit/6042943721aefa0bf7901769023ca229d93dee46))
* **agent:** add a chat actions menu beside the title and drop Select from row menus ([#320](https://github.com/digitalrelab/Starlight/issues/320)) ([24b682c](https://github.com/digitalrelab/Starlight/commit/24b682c9aa6429f9481ea5c1c86ceb58811b9434))
* **agent:** connect Cloudflare so agents can manage it ([#333](https://github.com/digitalrelab/Starlight/issues/333)) ([bb4a2ab](https://github.com/digitalrelab/Starlight/commit/bb4a2ab123aa96ece362ae3e77e2abccd7907bef))
* **agent:** drop or attach images in the composer ([#326](https://github.com/digitalrelab/Starlight/issues/326)) ([6aa57af](https://github.com/digitalrelab/Starlight/commit/6aa57affe15eaaa31ce2a55fb805cd630188fffe))
* **agent:** highlight the words that changed in each edit ([#310](https://github.com/digitalrelab/Starlight/issues/310)) ([e0de685](https://github.com/digitalrelab/Starlight/commit/e0de685a6abcfeb36497c32d7ebb67f847557445))
* **agent:** let agents search the web ([#305](https://github.com/digitalrelab/Starlight/issues/305)) ([c7d4b8e](https://github.com/digitalrelab/Starlight/commit/c7d4b8e8625c47191985e5d2304eb5972bf9f1de))
* **agent:** make chat easier to read ([#323](https://github.com/digitalrelab/Starlight/issues/323)) ([dadade7](https://github.com/digitalrelab/Starlight/commit/dadade70b7e1580cbb5516bf27f34160614a0adf))
* **agent:** make the chat audio player shorter ([#334](https://github.com/digitalrelab/Starlight/issues/334)) ([1c63917](https://github.com/digitalrelab/Starlight/commit/1c63917dc1e0d9624f3eae7bf9fad2fabc3a06de))
* **agent:** name chats and their branches with AI ([#324](https://github.com/digitalrelab/Starlight/issues/324)) ([4bfaa1e](https://github.com/digitalrelab/Starlight/commit/4bfaa1eafff86ba4c6f9968b72d5973bfeee2177))
* **agent:** paste and reference images in chats ([#311](https://github.com/digitalrelab/Starlight/issues/311)) ([80c0bf8](https://github.com/digitalrelab/Starlight/commit/80c0bf82c6d15dd9391acf826d9476595ced9770))
* **agent:** play videos and audio in chats ([#331](https://github.com/digitalrelab/Starlight/issues/331)) ([3a84fcb](https://github.com/digitalrelab/Starlight/commit/3a84fcb17d983167d9779a0f7f4423b0347533a6))
* **agent:** queue messages while the agent is replying ([#309](https://github.com/digitalrelab/Starlight/issues/309)) ([dc912bb](https://github.com/digitalrelab/Starlight/commit/dc912bb69bd7f78c914ae17588cfcda65d126613))
* **agent:** run Claude's commands in a sandbox so it asks less often ([#338](https://github.com/digitalrelab/Starlight/issues/338)) ([d2f6d01](https://github.com/digitalrelab/Starlight/commit/d2f6d01c15ebc5fda7ac55167ec7568c62623292))
* **agent:** share playback position between chats and the viewer ([#337](https://github.com/digitalrelab/Starlight/issues/337)) ([3cf7ab5](https://github.com/digitalrelab/Starlight/commit/3cf7ab5192b8fab6d94688cda24b3d1c02a9d2b7))
* **agent:** show a separate copy being made in the chat ([#306](https://github.com/digitalrelab/Starlight/issues/306)) ([78deba5](https://github.com/digitalrelab/Starlight/commit/78deba5469846ffb3e08bf6c874d5ecd301a36f8))
* **agent:** show when a chat can't be named ([#335](https://github.com/digitalrelab/Starlight/issues/335)) ([64c2239](https://github.com/digitalrelab/Starlight/commit/64c2239b09c05cf056e3f5239a21f4384a88306e))
* **agent:** steer a reply without stopping it ([#312](https://github.com/digitalrelab/Starlight/issues/312)) ([d69d072](https://github.com/digitalrelab/Starlight/commit/d69d072db74aa4cb4fe8036d31d83b196ca25dbc))
* **app:** resize the sidebar by dragging its edge ([#314](https://github.com/digitalrelab/Starlight/issues/314)) ([c40ac18](https://github.com/digitalrelab/Starlight/commit/c40ac1885e839eb6aee797f31d1f97c7c32d8bb5))
* **markdown:** open selected embeds with ⌘Enter ([#318](https://github.com/digitalrelab/Starlight/issues/318)) ([9df978a](https://github.com/digitalrelab/Starlight/commit/9df978a9546e45772c8db6b1822e4e1f34597046))
* **markdown:** select mentions with the arrow keys and open them with ⌘Enter ([#315](https://github.com/digitalrelab/Starlight/issues/315)) ([30f181c](https://github.com/digitalrelab/Starlight/commit/30f181c1a20c797e919d0c453f73bc543d32a40e))


### Bug Fixes

* **agent:** return focus to the chat after renaming it ([#346](https://github.com/digitalrelab/Starlight/issues/346)) ([11c26e3](https://github.com/digitalrelab/Starlight/commit/11c26e3b2eb4bb336def597123bba1e5c75fa2e6))
* **agent:** show the remove button on composer images and align them with the text ([#322](https://github.com/digitalrelab/Starlight/issues/322)) ([fcca53c](https://github.com/digitalrelab/Starlight/commit/fcca53ca4791345177f91d4fbcebb199400a61ce))
* **app:** keep room for the main panel when the sidebar is wide ([#317](https://github.com/digitalrelab/Starlight/issues/317)) ([5bc585f](https://github.com/digitalrelab/Starlight/commit/5bc585f74486c65237596fe95a6b5c11284e0d67))
* **browser:** name each pane's resize handle after its folder ([#319](https://github.com/digitalrelab/Starlight/issues/319)) ([d8e0bd3](https://github.com/digitalrelab/Starlight/commit/d8e0bd3f5e329b357ba73bcaa3beb6193884a6fe))
* **markdown:** color links by what they are and keep their destinations readable ([#325](https://github.com/digitalrelab/Starlight/issues/325)) ([81acd8b](https://github.com/digitalrelab/Starlight/commit/81acd8b6fe1118ef1cedb5e9e1fbba09254827fc))
* **markdown:** match the hand cursor over links to what a click opens ([#341](https://github.com/digitalrelab/Starlight/issues/341)) ([d9e3310](https://github.com/digitalrelab/Starlight/commit/d9e3310e504cf44e0adec949b4ad0a5aa87b45ff))
* **markdown:** open reference links wherever their definition is ([#344](https://github.com/digitalrelab/Starlight/issues/344)) ([8fa444c](https://github.com/digitalrelab/Starlight/commit/8fa444ca892a83c5801fc038905d95b239f994d5))
* **markdown:** style bracketed text as a link only when it is one ([#336](https://github.com/digitalrelab/Starlight/issues/336)) ([83d22b7](https://github.com/digitalrelab/Starlight/commit/83d22b7712fb181a94799a642cb51e10cf2c81b1))
* **ui:** cancel holds on Escape and let screen readers confirm ([#313](https://github.com/digitalrelab/Starlight/issues/313)) ([00a2c7c](https://github.com/digitalrelab/Starlight/commit/00a2c7c184b0a283ea7087f1e0904855e51c711d))
* **ui:** keep space around longer confirmation messages ([#328](https://github.com/digitalrelab/Starlight/issues/328)) ([c281b3a](https://github.com/digitalrelab/Starlight/commit/c281b3a682f14c1d97a28761e87292467adf9495))
* **ui:** make group headings look the same in menus and pickers ([#308](https://github.com/digitalrelab/Starlight/issues/308)) ([226248c](https://github.com/digitalrelab/Starlight/commit/226248c8ecd7a5f40ea673ec31e6796bbe2b660a))
* **ui:** make resize lines consistent across the app ([#316](https://github.com/digitalrelab/Starlight/issues/316)) ([68d6aa6](https://github.com/digitalrelab/Starlight/commit/68d6aa621b522a56bfc84a605c23f6005051f709))
* **viewer:** pause playback when the viewer opens ([#332](https://github.com/digitalrelab/Starlight/issues/332)) ([edd9341](https://github.com/digitalrelab/Starlight/commit/edd934192f128ab82f5145b86fe74d05b8721c95))


### Performance Improvements

* **agent:** remove links from titles in linear time ([#329](https://github.com/digitalrelab/Starlight/issues/329)) ([a790232](https://github.com/digitalrelab/Starlight/commit/a7902320ce790008c191cdcd4997a6916074096b))
* **agent:** show small previews of sent images ([#343](https://github.com/digitalrelab/Starlight/issues/343)) ([6bd17de](https://github.com/digitalrelab/Starlight/commit/6bd17de990a891a25e8e9535dadf09322a7b2d79))
* **client:** run requests without browser timer delays ([#342](https://github.com/digitalrelab/Starlight/issues/342)) ([844d4ce](https://github.com/digitalrelab/Starlight/commit/844d4ceb06c2a06c8c8c5b57976e781ae1bb6bea))

## [0.20.0](https://github.com/digitalrelab/Starlight/compare/v0.19.0...v0.20.0) (2026-11-29)


### Features

* **agent:** give commands secrets without putting them in the chat ([#288](https://github.com/digitalrelab/Starlight/issues/288)) ([39a43b2](https://github.com/digitalrelab/Starlight/commit/39a43b2e646038336b40a291ecec47eeab57bb63))
* **agent:** let chats work in a separate copy of a repository ([#303](https://github.com/digitalrelab/Starlight/issues/303)) ([e214d32](https://github.com/digitalrelab/Starlight/commit/e214d32a711054101a789a1d685b36ba4ca64fc5))
* **agent:** make chat statuses calmer and clearer ([#289](https://github.com/digitalrelab/Starlight/issues/289)) ([372b752](https://github.com/digitalrelab/Starlight/commit/372b752cf03083c863bc50b87419dfc4458661bf))
* **agent:** show an icon for what the agent is doing ([#286](https://github.com/digitalrelab/Starlight/issues/286)) ([ec89a7b](https://github.com/digitalrelab/Starlight/commit/ec89a7b400633098c82b57cc725c9963ffbe7644))
* **agent:** show steps as a calm timeline ([#301](https://github.com/digitalrelab/Starlight/issues/301)) ([1c48057](https://github.com/digitalrelab/Starlight/commit/1c48057746ad0decbf1c3b791e8084d24530daae))
* **agent:** show the files each reply edited and what changed ([#285](https://github.com/digitalrelab/Starlight/issues/285)) ([b5ff930](https://github.com/digitalrelab/Starlight/commit/b5ff9305df708d67191cba2b888137d7ac63eff5))
* **agent:** use each agent's coding prompt in projects with a repository ([#299](https://github.com/digitalrelab/Starlight/issues/299)) ([55518b1](https://github.com/digitalrelab/Starlight/commit/55518b1ec9796fbe1de4b257e254325a00e2e1d8))
* **desktop:** reopen the window where it was left ([#291](https://github.com/digitalrelab/Starlight/issues/291)) ([5b69033](https://github.com/digitalrelab/Starlight/commit/5b6903309111d0ff21f4f3d7f15b3a65588978db))
* **desktop:** show how many chats need approval on the Dock icon ([#293](https://github.com/digitalrelab/Starlight/issues/293)) ([e353b49](https://github.com/digitalrelab/Starlight/commit/e353b491d9e028642b5c357887cbe8dde3bf06a2))
* **projects:** show which projects need attention ([#290](https://github.com/digitalrelab/Starlight/issues/290)) ([1fc6b40](https://github.com/digitalrelab/Starlight/commit/1fc6b40ec147c6a39d962de3744743570d8565e6))


### Bug Fixes

* **agent:** show which step needs your OK ([#294](https://github.com/digitalrelab/Starlight/issues/294)) ([cdb266c](https://github.com/digitalrelab/Starlight/commit/cdb266ceef4a6ef7f2d370cd35ee7b8218e745fb))
* **filters:** keep a filter until its menu closes ([#298](https://github.com/digitalrelab/Starlight/issues/298)) ([debf1bf](https://github.com/digitalrelab/Starlight/commit/debf1bf2e9efb5af337ed197f5d9cd01be479948))
* **links:** finish updating links after a restart ([#296](https://github.com/digitalrelab/Starlight/issues/296)) ([85190cc](https://github.com/digitalrelab/Starlight/commit/85190ccecda488f3045601c9a31ff4073364278d))
* **projects:** let the delete dialog finish closing ([#300](https://github.com/digitalrelab/Starlight/issues/300)) ([0d88a7c](https://github.com/digitalrelab/Starlight/commit/0d88a7c360e47662aa5c78ad50caa666bda09a94))
* **ui:** keep menu options in place when they're checked ([#304](https://github.com/digitalrelab/Starlight/issues/304)) ([fbe5a26](https://github.com/digitalrelab/Starlight/commit/fbe5a264c6316b7b02cbd12555f6faba4754eeeb))
* **ui:** keep popups from changing while they close ([#292](https://github.com/digitalrelab/Starlight/issues/292)) ([886f04f](https://github.com/digitalrelab/Starlight/commit/886f04fa690d21d888668e103bc4ef445f9ce612))
* **ui:** keep popups in place until they finish closing ([#295](https://github.com/digitalrelab/Starlight/issues/295)) ([5d36bb0](https://github.com/digitalrelab/Starlight/commit/5d36bb0665516e372512ee16a27dfc425c417aad))

## [0.19.0](https://github.com/digitalrelab/Starlight/compare/v0.18.0...v0.19.0) (2026-11-29)


### Features

* **agent:** keep every chat in a project ([#280](https://github.com/digitalrelab/Starlight/issues/280)) ([91f2fd9](https://github.com/digitalrelab/Starlight/commit/91f2fd98b62f98f9c8f371e18c91c2632b2d5643))
* **agent:** let agents use any repository in the project ([#284](https://github.com/digitalrelab/Starlight/issues/284)) ([0ec3dfb](https://github.com/digitalrelab/Starlight/commit/0ec3dfbb492fbb58696fe8230fa73be2a8a6f877))
* **agent:** open chats in their own project ([#281](https://github.com/digitalrelab/Starlight/issues/281)) ([1861284](https://github.com/digitalrelab/Starlight/commit/18612842f321844b61cce2d609c5f0a91afeceb4))
* **agent:** show only the current project in Agent ([#282](https://github.com/digitalrelab/Starlight/issues/282)) ([ee0e2f5](https://github.com/digitalrelab/Starlight/commit/ee0e2f53c6873038799fd8b371d6443b3bd3d159))


### Bug Fixes

* **agent:** stop replies even when Codex is stuck ([#278](https://github.com/digitalrelab/Starlight/issues/278)) ([b1eacf6](https://github.com/digitalrelab/Starlight/commit/b1eacf648f4691b73100f36aced879d499e6046c))


### Performance Improvements

* **git:** find repositories faster in projects with many files or folders ([#283](https://github.com/digitalrelab/Starlight/issues/283)) ([c03e060](https://github.com/digitalrelab/Starlight/commit/c03e060863ebf3b07c15bcfa4c76d620d39f50fc))

## [0.18.0](https://github.com/digitalrelab/Starlight/compare/v0.17.0...v0.18.0) (2026-11-29)


### Features

* **agent:** find more of a project's repositories, and help agents use the right one ([#271](https://github.com/digitalrelab/Starlight/issues/271)) ([7f06236](https://github.com/digitalrelab/Starlight/commit/7f06236791b0eb37410126eac58cc2b3c13ee5d7))
* **projects:** delete a project's chats and drafts along with it ([#270](https://github.com/digitalrelab/Starlight/issues/270)) ([c053ee7](https://github.com/digitalrelab/Starlight/commit/c053ee7cd9ef9682d13277ecd1231e52fc4f8755))


### Bug Fixes

* **agent:** finish cleaning up deleted chats after a restart ([#272](https://github.com/digitalrelab/Starlight/issues/272)) ([6792f0a](https://github.com/digitalrelab/Starlight/commit/6792f0a4873387b74089dd15db2d8d8358bc06c0))
* **agent:** keep a prompt's text and buttons still while its panel slides ([#268](https://github.com/digitalrelab/Starlight/issues/268)) ([62e1f50](https://github.com/digitalrelab/Starlight/commit/62e1f502286e1631c4be8ffce3d26b763ad81127))
* **agent:** keep the latest message in view when you type a long reply or shrink the window ([#277](https://github.com/digitalrelab/Starlight/issues/277)) ([9f19d05](https://github.com/digitalrelab/Starlight/commit/9f19d0510856e6d3f75c73597670e1bd4b028c7d))
* **agent:** shorten the chat title and warning when you delete a chat ([#267](https://github.com/digitalrelab/Starlight/issues/267)) ([255fb6a](https://github.com/digitalrelab/Starlight/commit/255fb6ae9d1bb7ce9ac4b3c0febacdd797b93142))
* **agent:** show the whole outline around a selected mention in the composer ([#264](https://github.com/digitalrelab/Starlight/issues/264)) ([ef95127](https://github.com/digitalrelab/Starlight/commit/ef95127c28553f755fc52d0d10ed28da34997aed))
* **agent:** stop Claude from adding its credit to commits and pull requests ([#273](https://github.com/digitalrelab/Starlight/issues/273)) ([8b58947](https://github.com/digitalrelab/Starlight/commit/8b589479f1f9aa709d8186dc39c90747ead723d8))
* **host:** stop Codex, installers and commands that ignore requests to stop ([#276](https://github.com/digitalrelab/Starlight/issues/276)) ([4f779b6](https://github.com/digitalrelab/Starlight/commit/4f779b603e160c6fea5cd9881bdb5d6bf02b21d0))

## [0.17.0](https://github.com/digitalrelab/Starlight/compare/v0.16.0...v0.17.0) (2026-11-29)


### Features

* **agent:** let agents edit files and run commands, and choose what needs your OK ([#248](https://github.com/digitalrelab/Starlight/issues/248)) ([01d4c39](https://github.com/digitalrelab/Starlight/commit/01d4c3973051b83d77ac8269cf195df40118b2eb))
* **agent:** show bouncing dots while an image is generated, then grow them to reveal it ([#261](https://github.com/digitalrelab/Starlight/issues/261)) ([a960efd](https://github.com/digitalrelab/Starlight/commit/a960efd5617cab2454adf760d932a57fbf0cc09d))


### Bug Fixes

* **index:** keep files searchable when folders are replaced or hard-linked files move ([#262](https://github.com/digitalrelab/Starlight/issues/262)) ([2b47dce](https://github.com/digitalrelab/Starlight/commit/2b47dce4321fd31b1f0e7c4827dbcddf9b41ec1a))

## [0.16.0](https://github.com/digitalrelab/Starlight/compare/v0.15.0...v0.16.0) (2026-11-29)


### Features

* **agent:** open files and images over the chat, and return to your place when they close ([#253](https://github.com/digitalrelab/Starlight/issues/253)) ([8fc726c](https://github.com/digitalrelab/Starlight/commit/8fc726c678efb810a35dacc8ffe78e829970f64f))
* **agent:** show an image's actions as simple icons that line up with the chat ([#260](https://github.com/digitalrelab/Starlight/issues/260)) ([d87ef27](https://github.com/digitalrelab/Starlight/commit/d87ef2719e72d46105cb001540871f9b4a8faeeb))


### Bug Fixes

* **files:** save at least every 2 seconds while you type, without false warnings that the file changed ([#257](https://github.com/digitalrelab/Starlight/issues/257)) ([18ad077](https://github.com/digitalrelab/Starlight/commit/18ad077dd122d6a3633f58d1538c276e41588042))


### Performance Improvements

* **browser:** process each new photo, video and PDF only once ([#258](https://github.com/digitalrelab/Starlight/issues/258)) ([4e12dcb](https://github.com/digitalrelab/Starlight/commit/4e12dcba451ca18a347e2e719de79a8b3433386a))

## [0.15.0](https://github.com/digitalrelab/Starlight/compare/v0.14.0...v0.15.0) (2026-11-29)


### Features

* **agent:** choose a chat's Git repositories, so the agent can read what changed ([#230](https://github.com/digitalrelab/Starlight/issues/230)) ([da7ce68](https://github.com/digitalrelab/Starlight/commit/da7ce6862b3d2941be00b941d70312b600954c32))
* **agent:** generate images with Codex and save them to your project ([#247](https://github.com/digitalrelab/Starlight/issues/247)) ([34a435a](https://github.com/digitalrelab/Starlight/commit/34a435a98f40aeed2e09922d835d8e1d81c7383d))
* **agent:** open Agent from the top of the sidebar, with every chat and a project picker ([#237](https://github.com/digitalrelab/Starlight/issues/237)) ([b7a9b22](https://github.com/digitalrelab/Starlight/commit/b7a9b22aa40669815822404a406d2dfa8b5c6fa3))
* **agent:** show project images in chat replies ([#235](https://github.com/digitalrelab/Starlight/issues/235)) ([63d72d9](https://github.com/digitalrelab/Starlight/commit/63d72d9b3f4f320e8abc1dfde24d27e436f24765))
* **agent:** show which chats are replying, unread or failed, and when each was last active ([#228](https://github.com/digitalrelab/Starlight/issues/228)) ([772fad6](https://github.com/digitalrelab/Starlight/commit/772fad6fa637646b5f996afbb5b195e3ed3637ac))
* **browser:** filter files by type, size, date, color and more ([#242](https://github.com/digitalrelab/Starlight/issues/242)) ([2ebaca9](https://github.com/digitalrelab/Starlight/commit/2ebaca9fd268a900bb32c3169e6a38bba72256d4))
* **browser:** show a PDF's first page as its thumbnail ([#245](https://github.com/digitalrelab/Starlight/issues/245)) ([479abc4](https://github.com/digitalrelab/Starlight/commit/479abc49cc7ca74e076bc1f1988e1ae59880812b))
* **entries:** update links and embeds when their files move or are renamed in the app ([#221](https://github.com/digitalrelab/Starlight/issues/221)) ([48697a1](https://github.com/digitalrelab/Starlight/commit/48697a10f229aa2ce1d047d0faf4a59b53b01d09))
* **references:** keep links to files working when the files move ([#222](https://github.com/digitalrelab/Starlight/issues/222)) ([d46a3da](https://github.com/digitalrelab/Starlight/commit/d46a3dade9f6217676e287bcbadf413d52654e72))
* **viewer:** keep unsaved edits when you leave a file, and ask before losing them ([#231](https://github.com/digitalrelab/Starlight/issues/231)) ([3deeb68](https://github.com/digitalrelab/Starlight/commit/3deeb680dd5753ac0a87d40619a9d75a69d542ee))
* **viewer:** save a file right away with ⌘S ([#239](https://github.com/digitalrelab/Starlight/issues/239)) ([54eaff9](https://github.com/digitalrelab/Starlight/commit/54eaff9824bdec47aa7102315ac5c2a8fd35284c))


### Bug Fixes

* **agent:** keep a frozen Codex from holding up every provider ([#233](https://github.com/digitalrelab/Starlight/issues/233)) ([c0a211f](https://github.com/digitalrelab/Starlight/commit/c0a211fc34dc8b1a56b871c7263e2271e5a4d5bb))
* **agent:** stop Codex replies from getting stuck, garbled or mixed up ([#229](https://github.com/digitalrelab/Starlight/issues/229)) ([fa08cde](https://github.com/digitalrelab/Starlight/commit/fa08cde916f83ee7d53aeeb094ff55890a875232))
* **agent:** stop replies from running in deleted chats, and make Stop work right after sending ([#236](https://github.com/digitalrelab/Starlight/issues/236)) ([1ff6361](https://github.com/digitalrelab/Starlight/commit/1ff6361238b239243c1aa882c323bccc8567bc6a))
* **browser:** keep long file and folder names inside their rows and tiles ([#250](https://github.com/digitalrelab/Starlight/issues/250)) ([d48890e](https://github.com/digitalrelab/Starlight/commit/d48890e1d45604d3107c46639f5926136a40d0a5))
* **browser:** open a folder that was deleted and recreated ([#254](https://github.com/digitalrelab/Starlight/issues/254)) ([f59f5db](https://github.com/digitalrelab/Starlight/commit/f59f5dbd8d4780449004f4190d113750f1f99f20))
* **core:** finish indexing after Starlight quits or crashes partway through ([#243](https://github.com/digitalrelab/Starlight/issues/243)) ([2bb21b2](https://github.com/digitalrelab/Starlight/commit/2bb21b2d698911efcb3ae9cb7e4ae37a0dbd74f8))
* **core:** recover background tasks after errors and unplugged drives ([#225](https://github.com/digitalrelab/Starlight/issues/225)) ([e25c8e9](https://github.com/digitalrelab/Starlight/commit/e25c8e957ec8ba35b952c52a29dabfb4565ba0b3))
* **desktop:** keep the page visible when opening a folder that no longer exists ([#240](https://github.com/digitalrelab/Starlight/issues/240)) ([7ae4a04](https://github.com/digitalrelab/Starlight/commit/7ae4a04aca8f65dee6b81ee263507c66b7af73c8))
* **desktop:** show an error when a project or folder can't be created or added ([#246](https://github.com/digitalrelab/Starlight/issues/246)) ([17ad139](https://github.com/digitalrelab/Starlight/commit/17ad139395dbed815561896476b09dbf2436d722))
* **desktop:** show an error when an action fails ([#255](https://github.com/digitalrelab/Starlight/issues/255)) ([b25d3ea](https://github.com/digitalrelab/Starlight/commit/b25d3eaa130afcf6a4c3e238888cc4f245dd2d59))
* **search:** stop matching songs and PDFs by width and height ([#249](https://github.com/digitalrelab/Starlight/issues/249)) ([5db3ab9](https://github.com/digitalrelab/Starlight/commit/5db3ab9c3751569fff8badd5749c8dec70ac9bd1))
* **shell:** close open menus when a shortcut opens something over them ([#227](https://github.com/digitalrelab/Starlight/issues/227)) ([89db3dc](https://github.com/digitalrelab/Starlight/commit/89db3dcbd8f99a1ca867e8710a4a0afcfea878ed))
* **shell:** put keyboard focus back after closing the command palette, and stop a held Enter from choosing things ([#238](https://github.com/digitalrelab/Starlight/issues/238)) ([caf0e2f](https://github.com/digitalrelab/Starlight/commit/caf0e2f8cc6732fb14d8db4565d53f20bad39f72))
* stop names flashing in big folders, update code colors after a rename, and fit long names on document cards ([#241](https://github.com/digitalrelab/Starlight/issues/241)) ([cb2a3a1](https://github.com/digitalrelab/Starlight/commit/cb2a3a1b0973bcb60ca3b1440c89e90a9f889d80))


### Performance Improvements

* **agent:** keep chat lists fast however many chats there are ([#251](https://github.com/digitalrelab/Starlight/issues/251)) ([1140189](https://github.com/digitalrelab/Starlight/commit/11401892484ae983b3984097805aacc6543d1ef8))
* **browser:** open new folders faster while they're being indexed ([#252](https://github.com/digitalrelab/Starlight/issues/252)) ([61aaeb2](https://github.com/digitalrelab/Starlight/commit/61aaeb25811befe4196490e73e3788127472626d))
* **index:** stop long freezes when files are deleted or hidden folders change ([#256](https://github.com/digitalrelab/Starlight/issues/256)) ([9923a25](https://github.com/digitalrelab/Starlight/commit/9923a2537f0cf360dc6d465dbdd54a95f35bced7))

## [0.14.0](https://github.com/digitalrelab/Starlight/compare/v0.13.0...v0.14.0) (2026-11-28)


### Features

* **agent:** select several chats to delete at once, or delete a whole section ([#215](https://github.com/digitalrelab/Starlight/issues/215)) ([7b84403](https://github.com/digitalrelab/Starlight/commit/7b84403ae7fe6a4664a86e3331af0a007faa7f72))
* **git:** show a folder's repository, branch and changed files ([#205](https://github.com/digitalrelab/Starlight/issues/205)) ([90eae10](https://github.com/digitalrelab/Starlight/commit/90eae10c8e08fb13ae87d51c2b8065dcd23d4810))
* **settings:** give Git its own section, with connections and trusted repositories ([#224](https://github.com/digitalrelab/Starlight/issues/224)) ([e6b3ac6](https://github.com/digitalrelab/Starlight/commit/e6b3ac6922ce94892dd7654069ab356e4d65d126))
* **updates:** show what's new after an update ([#226](https://github.com/digitalrelab/Starlight/issues/226)) ([f7184e7](https://github.com/digitalrelab/Starlight/commit/f7184e7a4daf6bb409e0441cedcd8dbb1ab782bf))


### Bug Fixes

* **desktop:** let the window reload its page ([#220](https://github.com/digitalrelab/Starlight/issues/220)) ([07edd47](https://github.com/digitalrelab/Starlight/commit/07edd47e1486a5e1541e4c7aad45d2f0786876a8))
* **search:** find any supported audio file by duration ([#223](https://github.com/digitalrelab/Starlight/issues/223)) ([4c8ad91](https://github.com/digitalrelab/Starlight/commit/4c8ad919f9379dcba02b09a810164a29e6caa937))
* **viewer:** keep unsaved edits when a file's extension changes ([#216](https://github.com/digitalrelab/Starlight/issues/216)) ([b5f85c6](https://github.com/digitalrelab/Starlight/commit/b5f85c610a27633d30c22ce6d5d470780d58e7c8))

## [0.13.0](https://github.com/digitalrelab/Starlight/compare/v0.12.0...v0.13.0) (2026-11-28)


### Features

* **agent:** find files by type, size, date, color and more ([#206](https://github.com/digitalrelab/Starlight/issues/206)) ([a9755ed](https://github.com/digitalrelab/Starlight/commit/a9755ed946e21e15b36b1e95e998595fdbbd846b))
* **desktop:** open Settings with ⌘, from anywhere in the app ([#212](https://github.com/digitalrelab/Starlight/issues/212)) ([4e05198](https://github.com/digitalrelab/Starlight/commit/4e05198474dd8b9e89bc275e92506adfe017b2fe))
* **markdown:** show an embed in place of its line and treat it as one object ([#202](https://github.com/digitalrelab/Starlight/issues/202)) ([9645c8b](https://github.com/digitalrelab/Starlight/commit/9645c8bf3c0767d9a4deb2f60a93a97ed5bae88e))


### Bug Fixes

* **browser:** open the item a double-click starts on ([#199](https://github.com/digitalrelab/Starlight/issues/199)) ([e7b001e](https://github.com/digitalrelab/Starlight/commit/e7b001ea2229253abc25836db3bad087581346fd))
* **markdown:** open embeds reliably with ⌘-click, but not from their controls ([#214](https://github.com/digitalrelab/Starlight/issues/214)) ([762e21e](https://github.com/digitalrelab/Starlight/commit/762e21ed57fbad31b1d795b08a8073c54e0f5892))
* **projects:** show a single-folder project's name for its folder everywhere ([#217](https://github.com/digitalrelab/Starlight/issues/217)) ([3433f10](https://github.com/digitalrelab/Starlight/commit/3433f1008f32d48c6d3cc723d1217fd3df8c4d01))
* **shell:** turn off page shortcuts while a dialog asks a question ([#198](https://github.com/digitalrelab/Starlight/issues/198)) ([94c8889](https://github.com/digitalrelab/Starlight/commit/94c888908eb5a962a828f638e3cd6d9cc7ee2b81))
* **updates:** make "Try again" work after a failed install ([#213](https://github.com/digitalrelab/Starlight/issues/213)) ([69e2f3e](https://github.com/digitalrelab/Starlight/commit/69e2f3e9f68bba972ceb4ce5b53907ac25d489dd))
* **viewer:** keep a file open, playing and saving when it's renamed ([#208](https://github.com/digitalrelab/Starlight/issues/208)) ([bfe6122](https://github.com/digitalrelab/Starlight/commit/bfe612260bb3f259d5529f2afe67d699ae8769aa))

## [0.12.0](https://github.com/digitalrelab/Starlight/compare/v0.11.0...v0.12.0) (2026-11-28)


### Features

* **favorites:** follow moves and renames made outside Starlight ([#196](https://github.com/digitalrelab/Starlight/issues/196)) ([bef5d12](https://github.com/digitalrelab/Starlight/commit/bef5d12554d00d149308a0c9671bb2fcc2090cde))
* **projects:** treat a project with one folder as that folder ([#194](https://github.com/digitalrelab/Starlight/issues/194)) ([bde60c1](https://github.com/digitalrelab/Starlight/commit/bde60c13d21e56887df7012d52116ad7eb484061))
* **ui:** always show a hand cursor over text links ([#204](https://github.com/digitalrelab/Starlight/issues/204)) ([025735a](https://github.com/digitalrelab/Starlight/commit/025735a47358c6dbbec731ffc0824b974099906d))
* **updates:** show everything new since your version ([#201](https://github.com/digitalrelab/Starlight/issues/201)) ([337add8](https://github.com/digitalrelab/Starlight/commit/337add878c35b1c3f4fc6aebd110fdf7f0ceb783))


### Bug Fixes

* **agent:** make the agent card's Set up a plain link ([#203](https://github.com/digitalrelab/Starlight/issues/203)) ([23eb370](https://github.com/digitalrelab/Starlight/commit/23eb370082440e81c59da08924d23bd426658409))
* **desktop:** keep working when the computer goes offline ([#200](https://github.com/digitalrelab/Starlight/issues/200)) ([176315b](https://github.com/digitalrelab/Starlight/commit/176315bef2412799418a4d698724aa7c128e1fec))
* **markdown:** open chips with ⌘-click wherever they wrap and match their cursor to the click ([#209](https://github.com/digitalrelab/Starlight/issues/209)) ([9db72a2](https://github.com/digitalrelab/Starlight/commit/9db72a24b8e973c38859837e79aec6cee8deccb6))
* **updates:** show the right status while an update downloads ([#207](https://github.com/digitalrelab/Starlight/issues/207)) ([7c3b3ec](https://github.com/digitalrelab/Starlight/commit/7c3b3ec84cc257a1b98456628a4007b4eedbff92))

## [0.11.0](https://github.com/digitalrelab/Starlight/compare/v0.10.0...v0.11.0) (2026-11-28)


### Features

* **desktop:** allow only one copy of the app per data folder ([#189](https://github.com/digitalrelab/Starlight/issues/189)) ([5a2a8c4](https://github.com/digitalrelab/Starlight/commit/5a2a8c4dd7897f77f2b4019f110e1c4f5f8f93b5))
* **markdown:** embed a file from the slash menu or by typing ![ ([#186](https://github.com/digitalrelab/Starlight/issues/186)) ([e275ee4](https://github.com/digitalrelab/Starlight/commit/e275ee41a0562fa4aae699e8cb7b388bcb227269))


### Bug Fixes

* **browser:** end a rename when its item leaves the folder ([#191](https://github.com/digitalrelab/Starlight/issues/191)) ([b78e2de](https://github.com/digitalrelab/Starlight/commit/b78e2de51345e8d3cecb5cd22e80c14f1f0cdb94))
* **release:** publish releases only after their files are uploaded ([#192](https://github.com/digitalrelab/Starlight/issues/192)) ([8ebc9d1](https://github.com/digitalrelab/Starlight/commit/8ebc9d18c109b3a39428d2d5240cb02090d42b46))

## [0.10.0](https://github.com/digitalrelab/Starlight/compare/v0.9.0...v0.10.0) (2026-11-28)


### Features

* **browser:** keep the panel's columns still while the selection changes ([#182](https://github.com/digitalrelab/Starlight/issues/182)) ([b2c1fe9](https://github.com/digitalrelab/Starlight/commit/b2c1fe92684e2a611745c3570a18ca9ce4ce55f6))
* **favorites:** favorite files, folders and chats in the sidebar ([#180](https://github.com/digitalrelab/Starlight/issues/180)) ([0c984b8](https://github.com/digitalrelab/Starlight/commit/0c984b8169b905520523c0acf0722dcd4aad956d))
* **git:** check Git and connect GitHub from Settings › Git ([#173](https://github.com/digitalrelab/Starlight/issues/173)) ([9bf5ae5](https://github.com/digitalrelab/Starlight/commit/9bf5ae5c832c3e2f730d14bd4073e2dbce28caac))
* **projects:** open a new project inside its folder ([#190](https://github.com/digitalrelab/Starlight/issues/190)) ([f6f8547](https://github.com/digitalrelab/Starlight/commit/f6f85477f0d27e591c76f538b245e40aa48505ba))
* **viewer:** read PDFs in the viewer ([#170](https://github.com/digitalrelab/Starlight/issues/170)) ([bbbfbf8](https://github.com/digitalrelab/Starlight/commit/bbbfbf8dced5809f26def7a44c4d357f71e4a3a2))


### Bug Fixes

* **browser:** finish a rename even if its row disappears before it's saved ([#187](https://github.com/digitalrelab/Starlight/issues/187)) ([8a8791e](https://github.com/digitalrelab/Starlight/commit/8a8791ef5e5820d8c3611e5ea1582856aa6c3ba2))
* **shell:** remember only pages that open and forget them when they fail ([#185](https://github.com/digitalrelab/Starlight/issues/185)) ([56cbd3f](https://github.com/digitalrelab/Starlight/commit/56cbd3f9a8c377f538c7f075751dd85247f6769f))

## [0.9.0](https://github.com/digitalrelab/Starlight/compare/v0.8.0...v0.9.0) (2026-11-28)


### Features

* **agent:** keep a reply in progress when the app quits or crashes ([#177](https://github.com/digitalrelab/Starlight/issues/177)) ([8a46a71](https://github.com/digitalrelab/Starlight/commit/8a46a71b97a0a2597c71a87773764909b1516054))
* **agent:** let project chats search the project's files by name ([#164](https://github.com/digitalrelab/Starlight/issues/164)) ([7177099](https://github.com/digitalrelab/Starlight/commit/71770998f22c8eb450ab7b914b89d90dde703b87))
* **agent:** show the agent's thinking, with a switch in Settings › Chat ([#168](https://github.com/digitalrelab/Starlight/issues/168)) ([93d11ae](https://github.com/digitalrelab/Starlight/commit/93d11ae549effa86cc467f316f99c3cc8a1d3b4a))
* **agent:** update Claude Code and Codex from Settings › Providers ([#165](https://github.com/digitalrelab/Starlight/issues/165)) ([5a5f3e9](https://github.com/digitalrelab/Starlight/commit/5a5f3e9ca7555b195b1c6a2881cec0bcf9e6e118))
* **browser:** move files and folders by dragging them ([#169](https://github.com/digitalrelab/Starlight/issues/169)) ([27255ac](https://github.com/digitalrelab/Starlight/commit/27255ac3d9ec8a60e6d314ccbb79aa142facfad0))
* **browser:** reorder table columns by dragging their headers ([#167](https://github.com/digitalrelab/Starlight/issues/167)) ([603d96c](https://github.com/digitalrelab/Starlight/commit/603d96cb3f29d282e83c60593ffe4da2def4296f))
* **browser:** trash what it can and say what it couldn't ([#179](https://github.com/digitalrelab/Starlight/issues/179)) ([d234879](https://github.com/digitalrelab/Starlight/commit/d23487949501961b1881e8cd643c1db77e5ca429))
* **browser:** use the viewer's file title in the panel preview and keep renames steady ([#160](https://github.com/digitalrelab/Starlight/issues/160)) ([3a110a6](https://github.com/digitalrelab/Starlight/commit/3a110a68bcd39c79430386cfed78b919eaf77641))
* **markdown:** preview embedded files below their line ([#166](https://github.com/digitalrelab/Starlight/issues/166)) ([06352b4](https://github.com/digitalrelab/Starlight/commit/06352b44489d1aa0895ee2c37d6891a30ba7444e))
* **shell:** create anything from the sidebar + and ⌘N ([#157](https://github.com/digitalrelab/Starlight/issues/157)) ([a0b144f](https://github.com/digitalrelab/Starlight/commit/a0b144fa56f350cf62de393b5d46e7ca6821c28a))
* **shell:** welcome people without a project on a full-window screen ([#183](https://github.com/digitalrelab/Starlight/issues/183)) ([517e563](https://github.com/digitalrelab/Starlight/commit/517e563170a4f71320ed0c5b9e095ceaf380855b))


### Bug Fixes

* **agent:** end a reply even when it can't be saved ([#184](https://github.com/digitalrelab/Starlight/issues/184)) ([87e72ba](https://github.com/digitalrelab/Starlight/commit/87e72ba45121ac4d1823ed0b2439cffd99a61d46))
* **desktop:** serve the dev renderer on 127.0.0.1 ([#162](https://github.com/digitalrelab/Starlight/issues/162)) ([b177f83](https://github.com/digitalrelab/Starlight/commit/b177f838032ebb1706ef2c7a8a06f7808e4d897c))
* **desktop:** step history once per mouse button press ([#161](https://github.com/digitalrelab/Starlight/issues/161)) ([a8d0b95](https://github.com/digitalrelab/Starlight/commit/a8d0b955681b8a14de3e8b57ca3f5e6d8b44faa2))
* **entries:** never rename the wrong item or overwrite another one ([#172](https://github.com/digitalrelab/Starlight/issues/172)) ([b3b81aa](https://github.com/digitalrelab/Starlight/commit/b3b81aa508da77c08ae7a90e8d083d1894bf9d44))
* **entries:** never trash an item that replaced the one you confirmed ([#176](https://github.com/digitalrelab/Starlight/issues/176)) ([83c5fe3](https://github.com/digitalrelab/Starlight/commit/83c5fe35f3aaddff69c61c3ee29226081c3728f3))
* **host:** refuse to rename an item to the name of its hard link ([#181](https://github.com/digitalrelab/Starlight/issues/181)) ([3dbccdb](https://github.com/digitalrelab/Starlight/commit/3dbccdb0276682e0e3934757e7755c368df6bfd5))
* **shell:** keep the window frame in place between areas and when a page fails to load ([#174](https://github.com/digitalrelab/Starlight/issues/174)) ([c4af0ae](https://github.com/digitalrelab/Starlight/commit/c4af0ae8518cff5b8e682831c294fc4fbb71b0e9))
* **ui:** cancel a drag when a context menu is requested ([#175](https://github.com/digitalrelab/Starlight/issues/175)) ([de39f28](https://github.com/digitalrelab/Starlight/commit/de39f28293434e388c79d800d323a2b304cee15a))
* **viewer:** open find from anywhere in the viewer ([#171](https://github.com/digitalrelab/Starlight/issues/171)) ([f837c8e](https://github.com/digitalrelab/Starlight/commit/f837c8ece231b4c922b8048f293107a0ce5bb890))

## [0.8.0](https://github.com/digitalrelab/Starlight/compare/v0.7.0...v0.8.0) (2026-11-28)


### Features

* **agent:** sign in to Claude Code and Codex from Settings › Providers ([#154](https://github.com/digitalrelab/Starlight/issues/154)) ([1adbf68](https://github.com/digitalrelab/Starlight/commit/1adbf68fc621ddc7dd97fba21026fc61e8684c12))
* **browser:** rebuild the table with resizable, toggleable columns ([#150](https://github.com/digitalrelab/Starlight/issues/150)) ([409cdc9](https://github.com/digitalrelab/Starlight/commit/409cdc9e434ebe1d4c7c2148e299a569f1caf31f))
* **browser:** show audio cover art in grid tiles and file icons ([#153](https://github.com/digitalrelab/Starlight/issues/153)) ([1cc023f](https://github.com/digitalrelab/Starlight/commit/1cc023fb5b95592b42035195d5858fa700c5af9f))
* **viewer:** rename the open file from its title and keep extensions visible in long names ([#151](https://github.com/digitalrelab/Starlight/issues/151)) ([51a84a7](https://github.com/digitalrelab/Starlight/commit/51a84a7ac7669335925ee8cf6c7d2b6e55d50fdf))


### Bug Fixes

* **desktop:** bundle @starlight/color into the main build ([#158](https://github.com/digitalrelab/Starlight/issues/158)) ([c50207c](https://github.com/digitalrelab/Starlight/commit/c50207c4f60e69f05b6396d8c3f9ef0f8ef3791b))

## [0.7.0](https://github.com/digitalrelab/Starlight/compare/v0.6.0...v0.7.0) (2026-11-28)


### Features

* **agent:** install Claude Code and Codex from Settings › Providers ([#142](https://github.com/digitalrelab/Starlight/issues/142)) ([5a2e845](https://github.com/digitalrelab/Starlight/commit/5a2e8459e79b61645c2690b3dd312aaee74b2cca))
* **agent:** mention project files by their path in project chats ([#128](https://github.com/digitalrelab/Starlight/issues/128)) ([e7d5449](https://github.com/digitalrelab/Starlight/commit/e7d5449ea1ed48305ed51844d165b04f0ba6a4a5))
* **agent:** read PDFs as text and view any image, shrunk to fit ([#130](https://github.com/digitalrelab/Starlight/issues/130)) ([75fcec1](https://github.com/digitalrelab/Starlight/commit/75fcec11b718a7c4c579858946f0ae4425267f5c))
* **agent:** show the agent's tool calls in chats ([#124](https://github.com/digitalrelab/Starlight/issues/124)) ([f85fdbd](https://github.com/digitalrelab/Starlight/commit/f85fdbda3947465063bfdabd6bd3615fd0deed97))
* **agent:** show Thinking… whenever a reply goes quiet ([#145](https://github.com/digitalrelab/Starlight/issues/145)) ([56279c8](https://github.com/digitalrelab/Starlight/commit/56279c82c69a38a3cc1fb27c311b49149e37eaf7))
* **agent:** stop a reply and keep what was written when a turn stops or fails ([#137](https://github.com/digitalrelab/Starlight/issues/137)) ([833ab9b](https://github.com/digitalrelab/Starlight/commit/833ab9b7114c490088734f1a7b338980b84b8d92))
* **agent:** stop a reply with Esc ([#152](https://github.com/digitalrelab/Starlight/issues/152)) ([8d81138](https://github.com/digitalrelab/Starlight/commit/8d8113852f5b98cdf35ab134a489002fbdd4e1f8))
* **agent:** tell users which provider is missing and point them to setup ([#133](https://github.com/digitalrelab/Starlight/issues/133)) ([4fd644c](https://github.com/digitalrelab/Starlight/commit/4fd644c247ecfe79a0b91475246e39eb5644964a))
* **browser:** show file previews in Table and Panel rows ([#129](https://github.com/digitalrelab/Starlight/issues/129)) ([5c52023](https://github.com/digitalrelab/Starlight/commit/5c520239aec1894d0c1ebd29c1193d762dbc531d))
* **browser:** sort listings by name, size or modified date in every layout ([#140](https://github.com/digitalrelab/Starlight/issues/140)) ([1f05c3f](https://github.com/digitalrelab/Starlight/commit/1f05c3ff04fc0509bbc79096d64f5d02021767b3))
* **color:** name palette shades and search photos by colour, matching nova ([#126](https://github.com/digitalrelab/Starlight/issues/126)) ([3aee94b](https://github.com/digitalrelab/Starlight/commit/3aee94b9a0359ea5366b17e5d86ff5002c6c8d14))
* **projects:** choose an icon and color for each project ([#125](https://github.com/digitalrelab/Starlight/issues/125)) ([baa5aeb](https://github.com/digitalrelab/Starlight/commit/baa5aeba21b98867005b439c1d82e95bc7e08f7b))
* **shell:** derive navigation scope in one place and remember the last folder per project ([#132](https://github.com/digitalrelab/Starlight/issues/132)) ([14c94d4](https://github.com/digitalrelab/Starlight/commit/14c94d4576e71aedefa96352714c66d1d664d71f))
* **shell:** move history into the page header and add Files to the sidebar ([#135](https://github.com/digitalrelab/Starlight/issues/135)) ([77fdfc4](https://github.com/digitalrelab/Starlight/commit/77fdfc451b1ab084a581c137db3e8e844b2e0f15))
* **ui:** scroll horizontally in ScrollArea and use it for the Panel's columns ([#134](https://github.com/digitalrelab/Starlight/issues/134)) ([f38c491](https://github.com/digitalrelab/Starlight/commit/f38c491ebad094e87032daa3ee596b2689c15d6c))
* **viewer:** invite writing in empty markdown files, and hide placeholders in read-only editors ([#139](https://github.com/digitalrelab/Starlight/issues/139)) ([b171608](https://github.com/digitalrelab/Starlight/commit/b17160868d23ca083150ffea5933eafbd454a7b8))
* **viewer:** open details by default and add an Up next card for navigating files ([#141](https://github.com/digitalrelab/Starlight/issues/141)) ([6dcc224](https://github.com/digitalrelab/Starlight/commit/6dcc2242b673565e7fbc9d39293b5236794201e4))
* **viewer:** put folder navigation first in the sidebar and let it collapse ([#147](https://github.com/digitalrelab/Starlight/issues/147)) ([3c33d29](https://github.com/digitalrelab/Starlight/commit/3c33d2977707da1c347c7a712c8d7b95ea7757e8))
* **viewer:** replace Up next with folder navigation under the details ([#146](https://github.com/digitalrelab/Starlight/issues/146)) ([84682ca](https://github.com/digitalrelab/Starlight/commit/84682ca5f961bf260d045163a2047005f383b821))
* **viewer:** show embedded cover art in the audio player ([#136](https://github.com/digitalrelab/Starlight/issues/136)) ([64b8a87](https://github.com/digitalrelab/Starlight/commit/64b8a871e533158310b72074da82fbff18c40c76))
* **viewer:** show the open file's rendition in the title ([#148](https://github.com/digitalrelab/Starlight/issues/148)) ([cb6cb1d](https://github.com/digitalrelab/Starlight/commit/cb6cb1d65101ac13a2fbd9ef0db687be991a448a))


### Bug Fixes

* **agent:** let running tool lines shimmer without a spinner ([#131](https://github.com/digitalrelab/Starlight/issues/131)) ([1152fc9](https://github.com/digitalrelab/Starlight/commit/1152fc9c09998274ffbcc1eb3eb9a5cb7cdcb953))
* **shell:** keep the first sidebar item's focus ring from clipping ([#149](https://github.com/digitalrelab/Starlight/issues/149)) ([2c88ca1](https://github.com/digitalrelab/Starlight/commit/2c88ca138f2b569f6a8d2a2044453884db0d00cf))

## [0.6.0](https://github.com/digitalrelab/Starlight/compare/v0.5.0...v0.6.0) (2026-11-28)


### Features

* **agent:** keep unsent messages as drafts and unsent new chats as draft chats ([#115](https://github.com/digitalrelab/Starlight/issues/115)) ([dd4833c](https://github.com/digitalrelab/Starlight/commit/dd4833c34793a6e8ba87c9ab4393a13360b05594))
* **agent:** let project chats list and read the project's files ([#112](https://github.com/digitalrelab/Starlight/issues/112)) ([c9aae75](https://github.com/digitalrelab/Starlight/commit/c9aae753c79f9cb6e91bc3eb449a884773575ed8))
* **agent:** link project files by their path in the project ([#121](https://github.com/digitalrelab/Starlight/issues/121)) ([a51c35b](https://github.com/digitalrelab/Starlight/commit/a51c35b24b1399bfd246b509b19dc13b479b3990))
* **browser:** add a Panel layout that browses folders in columns ([#104](https://github.com/digitalrelab/Starlight/issues/104)) ([a0c4d78](https://github.com/digitalrelab/Starlight/commit/a0c4d78c1e8fefbf31a65a5c01d548ace1f073ba))
* **browser:** create folders and markdown files from the browser ([#95](https://github.com/digitalrelab/Starlight/issues/95)) ([bc4670f](https://github.com/digitalrelab/Starlight/commit/bc4670f7bbd0ffe96579a8e46dba1aff755b224e))
* **browser:** create markdown files instantly and open them ready to type ([#111](https://github.com/digitalrelab/Starlight/issues/111)) ([6f768c6](https://github.com/digitalrelab/Starlight/commit/6f768c67ab8f04fe860aa72178e1c33cb44220e4))
* **browser:** fit transparent images inside their grid tiles ([#99](https://github.com/digitalrelab/Starlight/issues/99)) ([f28f164](https://github.com/digitalrelab/Starlight/commit/f28f16480036c8e1ed215fffd27f19afb32ae177))
* **browser:** move files and folders to the Trash, one or many, after confirming ([#114](https://github.com/digitalrelab/Starlight/issues/114)) ([b4c3cdc](https://github.com/digitalrelab/Starlight/commit/b4c3cdc7e92b4202ca45023a80fb0240c65b5cbc))
* **browser:** rename files and folders in place ([#105](https://github.com/digitalrelab/Starlight/issues/105)) ([eb825ac](https://github.com/digitalrelab/Starlight/commit/eb825ac4b8b7e5ae01a0e86080116f4cbbc8f0ef))
* **browser:** select multiple items with mouse and keyboard ([#94](https://github.com/digitalrelab/Starlight/issues/94)) ([b57a766](https://github.com/digitalrelab/Starlight/commit/b57a7666b1c2c5984d310a3f30e1cf357fa1bc07))
* **desktop:** open a command palette with ⌘K to jump to projects, chats, settings and actions ([#89](https://github.com/digitalrelab/Starlight/issues/89)) ([9b53cc1](https://github.com/digitalrelab/Starlight/commit/9b53cc1203833a2a98e4740a87d6b951391871d6))
* **desktop:** toggle hidden files with ⌘⇧. ([#85](https://github.com/digitalrelab/Starlight/issues/85)) ([fbed40c](https://github.com/digitalrelab/Starlight/commit/fbed40cbcdef1df7418834394fcbcc55f9ff2b01))
* **editor:** find in document with ⌘F in markdown and code files ([#120](https://github.com/digitalrelab/Starlight/issues/120)) ([56e1ccd](https://github.com/digitalrelab/Starlight/commit/56e1ccdb9bc2adbb2b4feba99b503ef9c6b2c515))
* **errors:** name files plainly in error messages and report failed trashing in a toast ([#119](https://github.com/digitalrelab/Starlight/issues/119)) ([005d376](https://github.com/digitalrelab/Starlight/commit/005d376cd74c416e6911c24b70295084fd94fdd9))
* **index:** exclude names from search, editable in Settings → Files ([#108](https://github.com/digitalrelab/Starlight/issues/108)) ([4b595a4](https://github.com/digitalrelab/Starlight/commit/4b595a4ee8f873fd31dcc2052adc5174fd2b67d8))
* **index:** index every mount in the background and keep it current ([#97](https://github.com/digitalrelab/Starlight/issues/97)) ([1fef630](https://github.com/digitalrelab/Starlight/commit/1fef6309e8be2927bf0b460c7fcc2e8867af55a0))
* **markdown:** follow links with ⌘-click in the editor, including relative paths ([#113](https://github.com/digitalrelab/Starlight/issues/113)) ([db5c8d8](https://github.com/digitalrelab/Starlight/commit/db5c8d8f1179c89de27320b98a2cc4ec4f74d4f7))
* **markdown:** mention files, folders and chats with @ in markdown files, linked by relative path ([#118](https://github.com/digitalrelab/Starlight/issues/118)) ([401ebfe](https://github.com/digitalrelab/Starlight/commit/401ebfe5b40f01246f68120475723bfaebaa01bb))
* **markdown:** slash commands and formatting shortcuts in markdown files ([#109](https://github.com/digitalrelab/Starlight/issues/109)) ([8d8573e](https://github.com/digitalrelab/Starlight/commit/8d8573e2a0892f09bd6f433a6fd103d236afbc59))
* **media-player:** remember volume, speed and the visualizer switch across restarts ([#100](https://github.com/digitalrelab/Starlight/issues/100)) ([59c0c32](https://github.com/digitalrelab/Starlight/commit/59c0c32f5e1c77a82d7cbfefcc60a9d55230b0a9))
* **projects:** scope the sidebar to one project and switch from the footer ([#103](https://github.com/digitalrelab/Starlight/issues/103)) ([09b2eda](https://github.com/digitalrelab/Starlight/commit/09b2eda351e0746b98e40a5b96df5a23210b14e5))
* **references:** mention files, folders and chats with @ in the composer ([#96](https://github.com/digitalrelab/Starlight/issues/96)) ([4344d6c](https://github.com/digitalrelab/Starlight/commit/4344d6c1e2d1013a15231e0d44cacdf831557009))
* **references:** starchive: links to entries and chats, shown as chips ([#90](https://github.com/digitalrelab/Starlight/issues/90)) ([d1a53c4](https://github.com/digitalrelab/Starlight/commit/d1a53c492c49ee703f96059c66c7f1e0a91f78aa))
* **search:** find files and folders by name from the command palette ([#101](https://github.com/digitalrelab/Starlight/issues/101)) ([d16a8b2](https://github.com/digitalrelab/Starlight/commit/d16a8b24092af806689b61cd0fb26d880c36a133))
* **settings:** show AI plan usage limits on a Usage page ([#93](https://github.com/digitalrelab/Starlight/issues/93)) ([c1c6aca](https://github.com/digitalrelab/Starlight/commit/c1c6acaf85d05f95c5afcc2831d34bd960573477))
* **usage:** record usage over time and chart it on a History view ([#106](https://github.com/digitalrelab/Starlight/issues/106)) ([df1a66f](https://github.com/digitalrelab/Starlight/commit/df1a66ff9ff32b79f309c44a926ad52e9266a265))
* **usage:** refresh usage when a chat turn ends ([#98](https://github.com/digitalrelab/Starlight/issues/98)) ([0642e80](https://github.com/digitalrelab/Starlight/commit/0642e806f987c46b95cf1aa3fc7c83866d2e374f))
* **viewer:** open text and code files in an editor, with MDX and SVG support ([#107](https://github.com/digitalrelab/Starlight/issues/107)) ([3e14b02](https://github.com/digitalrelab/Starlight/commit/3e14b029e1b0fb1f6527851339f654b03cd9ed61))


### Bug Fixes

* **agent:** stop Codex chats viewing images anywhere on disk ([#110](https://github.com/digitalrelab/Starlight/issues/110)) ([0f2aff0](https://github.com/digitalrelab/Starlight/commit/0f2aff0bc756af8bff6f6070c180c6ba390fe01c))
* **browser:** stop placeholders showing through transparent previews ([#87](https://github.com/digitalrelab/Starlight/issues/87)) ([b5e319d](https://github.com/digitalrelab/Starlight/commit/b5e319d9ad3ec195cc089c3d24156438baeed8b4))
* **ui:** follow the system appearance until a theme is applied ([#86](https://github.com/digitalrelab/Starlight/issues/86)) ([1d00b11](https://github.com/digitalrelab/Starlight/commit/1d00b11f572e981bea41eda2d8592f4453db1891))
* **ui:** show pressed toggles as selected and favorites in the favorite color ([#92](https://github.com/digitalrelab/Starlight/issues/92)) ([93f6826](https://github.com/digitalrelab/Starlight/commit/93f6826285359a4189e2fa02d228d4d831ee0e9a))
* **usage:** keep reading usage when recording or parsing fails ([#116](https://github.com/digitalrelab/Starlight/issues/116)) ([663d0cb](https://github.com/digitalrelab/Starlight/commit/663d0cb8be6a4f53475f8cfa80bce71daaf01c5b))
* **viewer:** give the stage and inspector cards the raised surface ([#91](https://github.com/digitalrelab/Starlight/issues/91)) ([0059307](https://github.com/digitalrelab/Starlight/commit/0059307f986fa8f537cc7508afc4c5383bb4dd7c))


### Performance Improvements

* **catalog:** catalog every indexed photo and video in the background ([#123](https://github.com/digitalrelab/Starlight/issues/123)) ([aea9730](https://github.com/digitalrelab/Starlight/commit/aea97306dfffaf5680835b79f48df3162bbd3232))
* **client:** read providers on app focus instead of every page ([#102](https://github.com/digitalrelab/Starlight/issues/102)) ([232a995](https://github.com/digitalrelab/Starlight/commit/232a995ff7b69f9d016e3605c3cd57f00f861ac8))
* **index:** catch up from a saved checkpoint at startup instead of recrawling ([#122](https://github.com/digitalrelab/Starlight/issues/122)) ([9290363](https://github.com/digitalrelab/Starlight/commit/92903638cdb7b0e92fcfe317f811c550a0373aa7))
* **watch:** share one folder watcher per mount tree ([#117](https://github.com/digitalrelab/Starlight/issues/117)) ([45fd9dd](https://github.com/digitalrelab/Starlight/commit/45fd9dd90949c5d4d269859e591bf210afd22710))

## [0.5.0](https://github.com/digitalrelab/Starlight/compare/v0.4.0...v0.5.0) (2026-11-27)


### Features

* **agent:** add Codex as a provider ([#68](https://github.com/digitalrelab/Starlight/issues/68)) ([bb9408c](https://github.com/digitalrelab/Starlight/commit/bb9408cdf2bc8aadc934e7f390fe593abde0109a))
* **agent:** chats sidebar with rename and delete ([#48](https://github.com/digitalrelab/Starlight/issues/48)) ([bd60bbf](https://github.com/digitalrelab/Starlight/commit/bd60bbfdb11e9adc17c2afe8b9edcb0ed8a0e17c))
* **agent:** favourite models with their reasoning, and curated model lists ([#73](https://github.com/digitalrelab/Starlight/issues/73)) ([f717839](https://github.com/digitalrelab/Starlight/commit/f7178395b0f62430221a47d221f7b5f274fb1a81))
* **agent:** write chat messages in the markdown editor ([#70](https://github.com/digitalrelab/Starlight/issues/70)) ([6b93947](https://github.com/digitalrelab/Starlight/commit/6b939471301d86faabcfdf5f7697849afa696fd3))
* **browser:** captioned grid tiles and a folder shelf ([#56](https://github.com/digitalrelab/Starlight/issues/56)) ([a2626b1](https://github.com/digitalrelab/Starlight/commit/a2626b1b4a8612702fb77c8291dd94d508957da6))
* **browser:** prefetch a folder when it is hovered or selected ([#46](https://github.com/digitalrelab/Starlight/issues/46)) ([07c05a8](https://github.com/digitalrelab/Starlight/commit/07c05a8e2ce7769a9de04adb13c8e01dd01c043a))
* **browser:** work ahead on the open folder's previews and subfolders ([#49](https://github.com/digitalrelab/Starlight/issues/49)) ([e244f05](https://github.com/digitalrelab/Starlight/commit/e244f05d97aee3b8a532a2c0fdee9f9e37c847f8))
* **catalog:** extract palettes and pixel traits as properties, shown in the viewer ([#67](https://github.com/digitalrelab/Starlight/issues/67)) ([5f87162](https://github.com/digitalrelab/Starlight/commit/5f8716261efac742b9e975aaec4ca44907e939c4))
* **catalog:** give files stable ids that follow renames, moves and safe saves ([#60](https://github.com/digitalrelab/Starlight/issues/60)) ([1a62e2a](https://github.com/digitalrelab/Starlight/commit/1a62e2ae2b58b2cff5ef9a326e1e44defed0d30d))
* **catalog:** process pixel facts in the background, starting with ThumbHash placeholders ([#54](https://github.com/digitalrelab/Starlight/issues/54)) ([dc99b02](https://github.com/digitalrelab/Starlight/commit/dc99b02e1578b405f6d146a7c204d1b17d04872d))
* **catalog:** treat MP4 and MOV videos as media with dimensions, duration and frame previews ([#79](https://github.com/digitalrelab/Starlight/issues/79)) ([9720084](https://github.com/digitalrelab/Starlight/commit/9720084ea6c3d50a628fc461bb3231582fe892a7))
* **core:** keep entry and media watches in step with mounts and folder contents ([#75](https://github.com/digitalrelab/Starlight/issues/75)) ([2d47ac5](https://github.com/digitalrelab/Starlight/commit/2d47ac558566d3ad9cf6a7a9088b3f3ef1caeb3e))
* **desktop:** back and forward from the Go menu, swipes and mouse buttons ([#78](https://github.com/digitalrelab/Starlight/issues/78)) ([3744001](https://github.com/digitalrelab/Starlight/commit/3744001387659941d7273c7df9157e9459d430ec))
* **desktop:** follow the theme setting in the window and native UI ([#84](https://github.com/digitalrelab/Starlight/issues/84)) ([adc649f](https://github.com/digitalrelab/Starlight/commit/adc649fc52497739fcee2f8592bf9dd60a555407))
* **desktop:** step the interface size with the zoom shortcuts ([#43](https://github.com/digitalrelab/Starlight/issues/43)) ([738d289](https://github.com/digitalrelab/Starlight/commit/738d289ddf0fc59de08429376045cc9c379ee75e))
* **files:** save edited files through a versioned write pipeline, starting with Markdown ([#50](https://github.com/digitalrelab/Starlight/issues/50)) ([0fea058](https://github.com/digitalrelab/Starlight/commit/0fea058a1b37157833801d80969b7da796563047))
* **inspector:** show a file's details in a side panel in the browser and viewer ([#72](https://github.com/digitalrelab/Starlight/issues/72)) ([490b68b](https://github.com/digitalrelab/Starlight/commit/490b68b5669c40f752e659de8829a13ec8dbb6ee))
* **media-player:** add a shared player and use it for video in the viewer ([#62](https://github.com/digitalrelab/Starlight/issues/62)) ([081968d](https://github.com/digitalrelab/Starlight/commit/081968d23dd721999c8cfe42ae5b818893758e6a))
* **media-player:** play audio in the viewer with a frequency visualizer ([#71](https://github.com/digitalrelab/Starlight/issues/71)) ([1ae1e66](https://github.com/digitalrelab/Starlight/commit/1ae1e667f9a9c877fc64df882053e44e9daca3a3))
* **projects:** chats belong to a project ([#64](https://github.com/digitalrelab/Starlight/issues/64)) ([91c5b1e](https://github.com/digitalrelab/Starlight/commit/91c5b1ebcee790059aec5f88a82191b63394228e))
* **projects:** manage projects explicitly ([#59](https://github.com/digitalrelab/Starlight/issues/59)) ([851e581](https://github.com/digitalrelab/Starlight/commit/851e5816c63ec74ab54c392ecf6b70f03c83e34c))
* **settings:** add chat font and text size to Appearance ([#58](https://github.com/digitalrelab/Starlight/issues/58)) ([1a075d2](https://github.com/digitalrelab/Starlight/commit/1a075d28f4254298bb5956e9e2e52dec0ab049e2))
* **settings:** hide hidden files unless shown in Settings → Files ([#74](https://github.com/digitalrelab/Starlight/issues/74)) ([796963f](https://github.com/digitalrelab/Starlight/commit/796963fe490480b62bdccb1896ee81c4d8e88eef))
* **settings:** list the default chat font first ([#82](https://github.com/digitalrelab/Starlight/issues/82)) ([9cd827e](https://github.com/digitalrelab/Starlight/commit/9cd827e8dde9a2d8efccd0857621d1b5fefd16d7))
* **shell:** back and forward buttons in the sidebar titlebar ([#81](https://github.com/digitalrelab/Starlight/issues/81)) ([787aadf](https://github.com/digitalrelab/Starlight/commit/787aadf400ea16c10d880a6609f7556ee8e46381))
* **ui:** breadcrumbs primitive, current crumb no longer bold ([#69](https://github.com/digitalrelab/Starlight/issues/69)) ([f655ebc](https://github.com/digitalrelab/Starlight/commit/f655ebcb29bf4b9d0aaa4f5733aa00f2bc40d34f))
* **viewer:** mark unsaved changes with a dot beside the file name ([#52](https://github.com/digitalrelab/Starlight/issues/52)) ([484a3f8](https://github.com/digitalrelab/Starlight/commit/484a3f847aeb74661e538829c52f9c9dcfcc1728))


### Bug Fixes

* **desktop:** show the window once the page has rendered with its settings ([#63](https://github.com/digitalrelab/Starlight/issues/63)) ([157ba52](https://github.com/digitalrelab/Starlight/commit/157ba5215248d461214f6f19fc13cf4a88fdf749))
* **viewer:** give opened files their own history entry ([#66](https://github.com/digitalrelab/Starlight/issues/66)) ([a59ec99](https://github.com/digitalrelab/Starlight/commit/a59ec995ad97a925943ab2f82e9271c32d821f0d))


### Performance Improvements

* **agent:** keep Claude Code warm between turns ([#57](https://github.com/digitalrelab/Starlight/issues/57)) ([5cb2d2b](https://github.com/digitalrelab/Starlight/commit/5cb2d2bdb309c093b1956f1d8fb17c142bb4396f))
* **agent:** virtualize the chat transcript ([#76](https://github.com/digitalrelab/Starlight/issues/76)) ([94df414](https://github.com/digitalrelab/Starlight/commit/94df414a6fb3ca19d9ca40edcd8e43c21f96e1c1))
* **markdown:** keep typing fast in large files ([#65](https://github.com/digitalrelab/Starlight/issues/65)) ([56bbaea](https://github.com/digitalrelab/Starlight/commit/56bbaea665399e0beb2dc2e74676363e13b9f433))
* **previews:** key cached previews by file id so renames and moves keep them ([#83](https://github.com/digitalrelab/Starlight/issues/83)) ([ecefc8a](https://github.com/digitalrelab/Starlight/commit/ecefc8a3761f283f3d585976fbd27eee8f97046b))

## [0.4.0](https://github.com/digitalrelab/Starlight/compare/v0.3.0...v0.4.0) (2026-11-27)


### Features

* **agent:** chat with agent providers on an Agent page ([#29](https://github.com/digitalrelab/Starlight/issues/29)) ([40c826d](https://github.com/digitalrelab/Starlight/commit/40c826d743f7b6f7c2ee71da89fb793184a5fc0b))
* **agent:** pick the model and reasoning effort per message ([#39](https://github.com/digitalrelab/Starlight/issues/39)) ([4b40537](https://github.com/digitalrelab/Starlight/commit/4b4053721ed250b3a69213623d6b517c3a81638e))
* **core:** persist file facts in a versioned catalog, starting with image dimensions ([#40](https://github.com/digitalrelab/Starlight/issues/40)) ([ea4e295](https://github.com/digitalrelab/Starlight/commit/ea4e295003ae2409c0b1d2b4c944bacd1357b189))
* **desktop:** add an interface size setting to appearance ([#42](https://github.com/digitalrelab/Starlight/issues/42)) ([77f8c89](https://github.com/digitalrelab/Starlight/commit/77f8c89111408d7a0f4301539ae9737d2ba58955))
* **desktop:** add an Updates settings page with the version and a manual check ([#35](https://github.com/digitalrelab/Starlight/issues/35)) ([28eb3f4](https://github.com/digitalrelab/Starlight/commit/28eb3f46b2f4c31288e113a38636cded331cd519))
* **files:** classify files into kinds with colored icons ([#33](https://github.com/digitalrelab/Starlight/issues/33)) ([e9993f7](https://github.com/digitalrelab/Starlight/commit/e9993f7d5dd1d18758497804596ee8c98bfb5b00))
* **markdown:** add a markdown engine for release notes, files and chats ([#37](https://github.com/digitalrelab/Starlight/issues/37)) ([aa4e2ed](https://github.com/digitalrelab/Starlight/commit/aa4e2ed0772db70e0e1c55be623c10a4995b6399))
* **settings:** show disk usage by part in Settings › Disk ([#34](https://github.com/digitalrelab/Starlight/issues/34)) ([87b1448](https://github.com/digitalrelab/Starlight/commit/87b1448edb7d61d2a033b4cc910f94fe8ad213da))
* **ui:** use ScrollArea for the sidebar, settings pages and browser layouts ([#38](https://github.com/digitalrelab/Starlight/issues/38)) ([70e93f7](https://github.com/digitalrelab/Starlight/commit/70e93f796c4dce061ff24a5f0452a9fcc9bc0f74))


### Bug Fixes

* **desktop:** pre-bundle Base UI as one dependency to stop duplicate React in dev ([#31](https://github.com/digitalrelab/Starlight/issues/31)) ([a6d53c5](https://github.com/digitalrelab/Starlight/commit/a6d53c54c5a502de9fdd7643e74fa86aba0c1780))


### Performance Improvements

* **desktop:** cache thumbnails on disk and load them by visibility ([#30](https://github.com/digitalrelab/Starlight/issues/30)) ([edeb5bc](https://github.com/digitalrelab/Starlight/commit/edeb5bc029a55ea9bc48b1301d5d002fee9de07f))

## [0.3.0](https://github.com/digitalrelab/Starlight/compare/v0.2.0...v0.3.0) (2026-11-27)


### Features

* **agents:** detect agent providers, starting with Claude Code ([#18](https://github.com/digitalrelab/Starlight/issues/18)) ([106b69d](https://github.com/digitalrelab/Starlight/commit/106b69d7dbbbc96c4108fad68748ef6735206177))
* **desktop:** add Starlight app icon ([#25](https://github.com/digitalrelab/Starlight/issues/25)) ([e8b235e](https://github.com/digitalrelab/Starlight/commit/e8b235e20955cc9a10e809acd2af338f124b69f0))
* **desktop:** give each dev instance its own debugging port and a run skill ([#28](https://github.com/digitalrelab/Starlight/issues/28)) ([8b01335](https://github.com/digitalrelab/Starlight/commit/8b013352e76b383c90fce96d97c8003c99d92b31))
* **desktop:** reopen the last location and show update failures ([#26](https://github.com/digitalrelab/Starlight/issues/26)) ([3bdb348](https://github.com/digitalrelab/Starlight/commit/3bdb348a907d728abda7321db8bc47926c7a0a8c))
* **desktop:** scope dev instances to their checkout ([#22](https://github.com/digitalrelab/Starlight/issues/22)) ([f93ab7d](https://github.com/digitalrelab/Starlight/commit/f93ab7da2e5beefd1c51727915f2656f268a92e6))
* **settings:** back arrow in the settings footer and instant provider status ([#24](https://github.com/digitalrelab/Starlight/issues/24)) ([be17eaf](https://github.com/digitalrelab/Starlight/commit/be17eaf11fd8262f023678901883ea1e513d31e4))
* **viewer:** open images and videos in a full-window viewer ([#20](https://github.com/digitalrelab/Starlight/issues/20)) ([7b2b02f](https://github.com/digitalrelab/Starlight/commit/7b2b02fdc742c0cc04685cb4fce77f1d3edf8426))

## [0.2.0](https://github.com/digitalrelab/Starlight/compare/v0.1.0...v0.2.0) (2026-11-27)


### Features

* **desktop:** check for updates on focus and every 15 minutes ([#19](https://github.com/digitalrelab/Starlight/issues/19)) ([b948bce](https://github.com/digitalrelab/Starlight/commit/b948bce07c60ed457bb0311afe8fe94463357388))
* **workspaces:** model files as source entries mounted into workspaces ([#13](https://github.com/digitalrelab/Starlight/issues/13)) ([b15f19d](https://github.com/digitalrelab/Starlight/commit/b15f19d988bc76a1dfa25a974805bf12c05d98fe))

## 0.1.0 (2026-11-27)

### Features

- **browser:** add switchable layouts with a justified photo grid ([#8](https://github.com/digitalrelab/Starlight/issues/8)) ([019b8d7](https://github.com/digitalrelab/Starlight/commit/019b8d7e3a98576f65df6c1340ca2b686b6d8486))
- **desktop:** add settings with appearance pointer cursors ([#5](https://github.com/digitalrelab/Starlight/issues/5)) ([5ae77d2](https://github.com/digitalrelab/Starlight/commit/5ae77d2e81f5ffb51c372896960872b18a75953d))
- **desktop:** add sidebar app shell ([7981dbd](https://github.com/digitalrelab/Starlight/commit/7981dbd49208da180e486548c059522e3c6f39f3))
- **desktop:** add sidebar app shell ([4be7ac1](https://github.com/digitalrelab/Starlight/commit/4be7ac1ea39f83749b0014cef00e4632c02525a5))
- **desktop:** auto-update macOS builds from GitHub Releases ([3785ee2](https://github.com/digitalrelab/Starlight/commit/3785ee29edfd436f9d9113ba02853adcea458862))
- **desktop:** auto-update macOS builds from GitHub Releases ([f614f53](https://github.com/digitalrelab/Starlight/commit/f614f53eb5cac3f4c9600592e58ea1d2d3f74387))
- **desktop:** on-demand updates from the sidebar footer with release notes ([#6](https://github.com/digitalrelab/Starlight/issues/6)) ([dcbb171](https://github.com/digitalrelab/Starlight/commit/dcbb171468a678927a6563a00b2814c0032d918f))
- **desktop:** theme and appearance preferences like nova-web ([#10](https://github.com/digitalrelab/Starlight/issues/10)) ([795b19d](https://github.com/digitalrelab/Starlight/commit/795b19d11cfea2acf95d34e2a24ea23a6e85bb61))
- **host:** watch workspace entries with @parcel/watcher ([#9](https://github.com/digitalrelab/Starlight/issues/9)) ([7d2d98f](https://github.com/digitalrelab/Starlight/commit/7d2d98fe93fe82a31e23b652a0dc0b0eca4349b8))
- **ui:** adopt Starchive brand theme ([#7](https://github.com/digitalrelab/Starlight/issues/7)) ([e1d72cf](https://github.com/digitalrelab/Starlight/commit/e1d72cfbf5b9c704901700b7729381b4eb827220))
- **ui:** use Hugeicons Pro icons ([b755d8d](https://github.com/digitalrelab/Starlight/commit/b755d8db06544df844e02d551758e7edddd62374))

### Bug Fixes

- **browser:** fall back to the nearest existing folder ([#11](https://github.com/digitalrelab/Starlight/issues/11)) ([82ded9e](https://github.com/digitalrelab/Starlight/commit/82ded9ee169f8862707513ae94f5909090cc3613))
- **ci:** authenticate private registry and start versions at 0.1.0 ([103f29a](https://github.com/digitalrelab/Starlight/commit/103f29a626f660eef9353624f19e5d7d5d57a8d5))
- **desktop:** isolate dev data per worktree ([c58bd9e](https://github.com/digitalrelab/Starlight/commit/c58bd9e4b35e3b5229efb37566427cb61b9659c5))
- **desktop:** ship Intel builds alongside Apple Silicon ([#12](https://github.com/digitalrelab/Starlight/issues/12)) ([1df3feb](https://github.com/digitalrelab/Starlight/commit/1df3febce3d2430453a2534e0b760769a590c5a7))
- **ui:** selected nav item keeps its tint on hover ([#14](https://github.com/digitalrelab/Starlight/issues/14)) ([3bac8fe](https://github.com/digitalrelab/Starlight/commit/3bac8fe7888674d0ca32e4f5405532e2eee3ee52))
