# 3D素材と加工内容 / Asset provenance

## 頭部 / Head

[MakeHuman hm08 base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) · MakeHuman team · CC0. [MakeHuman license, section C](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md).

頭と首の一部を取り出し、座標を量子化しました。元の4,451頂点・4,420四角形を描画時に分割し、調整した輪郭、目、鼻、口などの形状に沿って陰影を付けます。眼球、眼鏡、髪、襟、描画コードはこの工房で作成しました。

The renderer uses quantized vertices and face indices for a head and upper neck. It subdivides the mesh and deforms the geometry before computing normals. The eyes, glasses, hair, collar and rendering code are specific to this workshop.

## 肌 / Surface materials

[MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) · makehuman_system · CC0. [Source archive](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip).

肌の3つの質感は、次の素材のうち頭部メッシュが参照する領域を使っています。色の成分をタイルにまとめ、部位の位置と対応付けました。素材名は出典の識別用です。作った人物の年齢、性別、出自の推定には使いません。

The local material table contains only samples from the head mesh UV islands and their filtering margin. The names below identify the original inputs. Selecting a material does not assign demographic traits to the character.

| 選択肢 / Label | Asset path | Input SHA-256 |
|---|---|---|
| 頭部 / Head | 3dobjs/base.obj | 8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c |
| 自然 / Natural | skins/young_caucasian_male/young_lightskinned_male_diffuse.png | 862a26e335e958b70534cb5f0d7c47ef30ab148a56c42b3e9da969cf76f12963 |
| 陰影 / Defined | skins/middleage_asian_male/middleage_lightskinned_male_diffuse2.png | e897c4cc1b6ad5d10a7d2b2be92402feda4e772e6582dfaf0a1e8fc4621d8097 |
| やわらか / Soft | skins/young_caucasian_female2/young_lightskinned_female_diffuse2.png | 8d1fb3ceedf142fad32a3504eca1feb4539aecca6de66acde1514b9a61fc7ba0 |

No MakeHuman application code is included. The CC0 designations above apply to the listed source assets.

## 造形用の追加素材 / Studio material


2026年12月23日。組み込みの image_gen で、架空の成人の正面像を1枚生成。この版には同一のPNGを complexion.js に埋め込みました。外部サービスへの送信やゲーム中の画像生成は行いません。

material.js は正面像の肌の色の変化をモデルの変形前の位置に対応付け、目の開口部、鼻孔、唇の境界、顔の側面では影響を弱めます。モデル全体の照明や髪、服は別途計算します。肌の素材を複数の人物で共用すると特徴が似る可能性があり、多人数での評価は今後の課題です。

The built-in image_gen tool generated one fictional adult reference for skin and brow variation. The PNG is bundled in complexion.js for offline use. The mesh, lighting, eyes, hair and clothing are rendered in the browser.

### 生成時の指示 / Prompt

> Photorealistic-natural 3D character texture resource. Create one high-resolution square neutral diffuse color reference portrait of a fully fictional 34 year old Japanese man with a slim angular face, naturally straight medium dark brows, dark brown eyes, medium narrow nose with softly rounded tip, slightly defined cheekbones, understated kind and alert neutral expression, lips completely closed, looking straight ahead. Extremely short shaved scalp with no fringe or hair across forehead. Clean shaven jaw, slight natural follicle texture. Perfectly straight on, level camera with a 150mm telephoto, near orthographic, no tilt, no turn. Face centered, nose bridge aligned to image vertical centerline. Crown, both ears and chin fully in frame, chin near the bottom, top of scalp near top of frame. Plain cloudy neutral grey backdrop. Flat uniform cross-polarized lighting from all directions as for a photogrammetry capture, no shadow across either side of face. Natural unretouched fine pores, subtle irregularity in skin color, natural lip creases, individual eyebrow hairs, light under-eye folds, skin nuances. Accurate and true to life, no cosmetics, no glasses, no facial jewelry, no text or graphic components. Just a single practical, unglamourized, evenly lit straight-on face reference.

## 歴史上の人物の肖像 / Historical portraits

出典　国立国会図書館 [「近代日本人の肖像」](https://www.ndl.go.jp/portrait/)（2026年12月23日確認）。番号は人物ページでの画像の順番です。

| 人物・掲載ページ | Portrait | 画像番号 / No. | 元画像 / JPEG |
|---|---|---:|---|
| [渋沢栄一](https://www.ndl.go.jp/portrait/datas/104/) | Eiichi Shibusawa | 1 | [0104_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0104_1.jpg) |
| [津田梅子](https://www.ndl.go.jp/portrait/datas/292/) | Umeko Tsuda | 11 | [0292_11.jpg](https://www.ndl.go.jp/portrait/img/portrait/0292_11.jpg) |
| [北里柴三郎](https://www.ndl.go.jp/portrait/datas/259/) | Shibasaburō Kitasato | 1 | [0259_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0259_1.jpg) |
| [福沢諭吉](https://www.ndl.go.jp/portrait/datas/185/) | Yukichi Fukuzawa | 7 | [0185_7.jpg](https://www.ndl.go.jp/portrait/img/portrait/0185_7.jpg) |
| [樋口一葉](https://www.ndl.go.jp/portrait/datas/315/) | Ichiyō Higuchi | 1 | [0315_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0315_1.jpg) |
| [野口英世](https://www.ndl.go.jp/portrait/datas/312/) | Hideyo Noguchi | 1 | [0312_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0312_1.jpg) |
| [夏目漱石](https://www.ndl.go.jp/portrait/datas/307/) | Sōseki Natsume | 3 | [0307_3.jpg](https://www.ndl.go.jp/portrait/img/portrait/0307_3.jpg) |
| [与謝野晶子](https://www.ndl.go.jp/portrait/datas/347/) | Akiko Yosano | 1 | [0347_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0347_1.jpg) |
| [土方歳三](https://www.ndl.go.jp/portrait/datas/316/) | Toshizō Hijikata | 1 | [0316_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0316_1.jpg) |
| [平塚らいてう](https://www.ndl.go.jp/portrait/datas/380/) | Raichō Hiratsuka | 2 | [0380_2.jpg](https://www.ndl.go.jp/portrait/img/portrait/0380_2.jpg) |
| [伊藤博文](https://www.ndl.go.jp/portrait/datas/12/) | Hirobumi Itō | 1 | [0012_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/0012_1.jpg) |
| [人見絹枝](https://www.ndl.go.jp/portrait/datas/6452/) | Kinue Hitomi | 1 | [6452_1.jpg](https://www.ndl.go.jp/portrait/img/portrait/6452_1.jpg) |

[展示会のご利用について](https://www.ndl.go.jp/portrait/about)によると、掲載されている肖像画像はすべて著作権の保護期間が満了しており、商用を含め、利用の際の申し込みは不要です。出典を記載し、[国立国会図書館のコンテンツ利用規約](https://www.ndl.go.jp/sitepolicy/terms)を確認してください。肖像画像に上記の3D素材のライセンスは適用されません。

加工・表示　Montage Forge（IPUSIRON）。元のJPEGを変更せずにBase64で `assets/heritage.js` と `assets/heritage-japan.js` に収録し、画面では顔の周囲を切り出して拡大・縮小し、手で位置を決めた目印を重ねています。目印、説明、3Dの原型、年齢や色などの仮設定は本ツール独自のものです。国立国会図書館が制作・監修した復元像ではありません。

Source · [National Diet Library, Japan, Portraits of Modern Japanese Historical Figures](https://www.ndl.go.jp/portrait/). The numbers follow the order on each entry page. The [exhibition notice](https://www.ndl.go.jp/portrait/about) states that copyright protection for the portrait images has expired. The library requests attribution and does not require an application, including for commercial use. See the [NDL terms](https://www.ndl.go.jp/sitepolicy/terms).

Montage Forge (IPUSIRON) stores the original JPEG bytes as Base64 and supplies the on-screen crops, scaling, hand-placed guides, commentary and editable 3D studies. The library did not create or endorse these estimates. The licenses for the 3D assets above are separate.

## 海外の肖像 / Additional historical portraits

人物名から各資料の所蔵・掲載ページを、JPEGから同梱した画像の配布元を開けます。権利に関する記載は各資料ページの表示に基づきます。利用の際は画像ごとの表示をご確認ください。

Each name links to the source record. Each JPEG link points to the image used in the gallery. Rights notes refer to the linked records. Check the individual terms for your intended use.

### 米国議会図書館 / Library of Congress

`assets/heritage-us.js`

| 人物・掲載ページ / Person and source | 画像 / File | 撮影・所蔵・権利表示 / Credits and rights notes |
|---|---|---|
| [エイブラハム・リンカーン / Abraham Lincoln](https://www.loc.gov/pictures/item/2013649738/) | [JPEG](https://tile.loc.gov/storage-services/service/pnp/cph/3a10000/3a16000/3a16500/3a16523r.jpg) | Alexander Gardner, 1863-11-08. Library of Congress, Prints & Photographs Division, LC-USZ62-14258. [Public domain · published or registered before 1931](https://commons.wikimedia.org/wiki/File%3APresident_Abraham_Lincoln%2C_head-and-shoulders_portrait%2C_facing_front_LCCN2013649738.jpg#Licensing) |
| [ハリエット・タブマン / Harriet Tubman](https://www.loc.gov/item/2018645051/) | [JPEG](https://tile.loc.gov/storage-services/service/pnp/ppmsca/54200/54232v.jpg) | Harvey B. Lindsley, probably 1871–1876, print 1895–1910. Collection of the Smithsonian National Museum of African American History and Culture shared with the Library of Congress, LC-DIG-ppmsca-54232. [Public domain · published or registered before 1931](https://commons.wikimedia.org/wiki/File%3APortrait_of_Harriet_Tubman_LCCN2018645051.tif#Licensing) |
| [トーマス・エジソン / Thomas Edison](https://www.loc.gov/pictures/item/89714702/) | [JPEG](https://cdn.loc.gov/service/pnp/cph/3b40000/3b44000/3b44100/3b44155r.jpg) | J.M. White & Co., 1893, U.S. Copyright Office 3351Y2. Library of Congress, Prints & Photographs Division, LC-USZ62-98066. [Public domain · published or registered before 1931](https://commons.wikimedia.org/wiki/File%3AThomas_Edison%2C_half-length_portrait%2C_facing_front%29_-_J.M._White_%26_Co_LCCN89714702.jpg#Licensing) |
| [スーザン・B・アンソニー / Susan B. Anthony](https://www.loc.gov/pictures/item/2001704086/) | [JPEG](https://tile.loc.gov/storage-services/service/pnp/ppmsca/39000/39001v.jpg) | Frances Benjamin Johnston, 1900–1906. Frances Benjamin Johnston Photograph Collection, Library of Congress, Prints & Photographs Division, LC-DIG-ppmsca-39001. [Public domain · published or registered before 1931](https://commons.wikimedia.org/wiki/File%3ASusan_B._%28Susan_Brownell%29_Anthony%2C_1820-1906_LCCN2001704086.jpg#Licensing) |
| [マーク・トウェイン / Mark Twain](https://www.loc.gov/pictures/item/2004678589/) | [JPEG](https://cdn.loc.gov/service/pnp/cph/3a20000/3a29000/3a29500/3a29545r.jpg) | Abdullah Frères, Constantinople, 1867. Library of Congress, Prints & Photographs Division, LC-USZ62-28851. [Public domain · published or registered before 1931](https://commons.wikimedia.org/wiki/File%3ASamuel_Langhorne_Clemens%2C_aka_Mark_Twain%2C_head-and-shoulders_portrait%2C_facing_front%29_-_Abdullah_Fr%C3%A8res_Phot_LCCN2004678589.jpg#Licensing) |
| [クララ・バートン / Clara Barton](https://www.loc.gov/pictures/item/2005693027/) | [JPEG](https://cdn.loc.gov/service/pnp/cph/3b20000/3b23000/3b23000/3b23025r.jpg) | J.E. Purdy, Boston (1904 copyright claimant, U.S. Copyright Office H49398). Library of Congress, Prints & Photographs Division, LC-USZ62-75827. [Public domain · published or registered before 1931](https://commons.wikimedia.org/wiki/File%3AClara_Barton%2C_head-and-shoulders_portrait%2C_facing_front_LCCN2005693027.jpg#Licensing) |

### ウィキメディア・コモンズ / Wikimedia Commons

`assets/heritage-world.js`

| 人物・掲載ページ / Person and source | 画像 / File | 撮影・所蔵・権利表示 / Credits and rights notes |
|---|---|---|
| [マリー・キュリー / Marie Curie](https://commons.wikimedia.org/wiki/File:Marie_Curie_-_Henri_Manuel.jpg) | [JPEG](https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Marie_Curie_-_Henri_Manuel.jpg/500px-Marie_Curie_-_Henri_Manuel.jpg) | Henri Manuel (1874–1947), c. 1920. Bibliothèque Marguerite Durand. Commons public domain, life + 75 years, pre-1931 U.S. publication or registration. |
| [グスタフ・マーラー / Gustav Mahler](https://commons.wikimedia.org/wiki/File:Photo_of_Gustav_Mahler_by_Moritz_N%C3%A4hr_01a.jpg) | [JPEG](https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Photo_of_Gustav_Mahler_by_Moritz_N%C3%A4hr_01a.jpg/500px-Photo_of_Gustav_Mahler_by_Moritz_N%C3%A4hr_01a.jpg) | Moritz Nähr (1859–1945), 1907. Richard Specht, Gustav Mahler (1913), plate 12. Commons public domain, life + 75 years, pre-1931 U.S. publication or registration. |
| [フローレンス・ナイチンゲール / Florence Nightingale](https://commons.wikimedia.org/wiki/File:Florence_Nightingale_by_Henry_Hering%2C_1858.jpg) | [JPEG](https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Florence_Nightingale_by_Henry_Hering%2C_1858.jpg/960px-Florence_Nightingale_by_Henry_Hering%2C_1858.jpg) | Henry Hering (1814–1893), c. 1857–1858. Edward Cook, The Life of Florence Nightingale (1913). Commons PD-US, reproduced in 1913. Henry Hering died in 1893 ([National Portrait Gallery](https://www.npg.org.uk/collections/search/person/mp65595/henry-hering)). |
| [サラ・ベルナール / Sarah Bernhardt](https://commons.wikimedia.org/wiki/File:Sarah_Bernhardt_by_Nadar%2C_2.jpg) | [JPEG](https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Sarah_Bernhardt_by_Nadar%2C_2.jpg/960px-Sarah_Bernhardt_by_Nadar%2C_2.jpg) | Félix Nadar (1820–1910), 1864. U.S. National Library of Medicine, Circulating Now. Commons public domain, life + 100 years, pre-1931 U.S. publication or registration. |
| [ピョートル・チャイコフスキー / Pyotr Ilyich Tchaikovsky](https://commons.wikimedia.org/wiki/File:Tchaikovsky_by_Reutlinger_%28cropped%29.jpg) | [JPEG](https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Tchaikovsky_by_Reutlinger_%28cropped%29.jpg/500px-Tchaikovsky_by_Reutlinger_%28cropped%29.jpg) | Attributed to Émile Reutlinger (1825–1907), 1888, published 1904. NYPL Digital Gallery, image 1158492. Commons public domain, life + 70 years, pre-1931 U.S. publication or registration. |
| [ラビンドラナート・タゴール / Rabindranath Tagore](https://commons.wikimedia.org/wiki/File:Rabindranath_Tagore_by_Hugo_Erfurth.jpg) | [JPEG](https://upload.wikimedia.org/wikipedia/commons/1/12/Rabindranath_Tagore_by_Hugo_Erfurth.jpg) | Hugo Erfurth (1874–1948), 1920s. Gelatin silver print, via Artnet. Commons PD-Art, PD-old-75-expired, pre-1931 U.S. publication or registration. |

Montage Forge（IPUSIRON）は、各配布元のJPEGをそのままBase64で同梱し、表示時に顔の周囲を拡大しています。目印や原型は写真を見ながら作成した習作です。配布元による監修は受けていません。

Montage Forge (IPUSIRON) bundles the downloaded JPEG files unchanged as Base64 and frames the faces on screen. The guides and models are independent studies. The source institutions did not review them.
