# LOADPLAN warehouse pilot

[简体中文](README.zh-CN.md) · [Download the Excel workbook](../../public/examples/warehouse-pilot-three-orders.xlsx)

Ask one warehouse operator to make a driver manifest from an empty project on their phone. Have a colleague familiar with deliveries use only the manifest to identify the packs for each address. The sites, references, dimensions and weights are fictional. Pack IDs match across the workspace, unload preview and manifest for each run.

| Address | Order | Goods | Expected packs |
| --- | --- | --- | ---: |
| Demo Site A | WP-101 | Six 3 m timber pieces (18 LM) | 1 |
| Demo Site A | WP-102 | Five 2.4 × 1.2 m plywood sheets (5 ST) | 1 |
| Demo Site B | WP-103 | Four 4.2 m timber pieces (16.8 LM) and one pallet of eight bags (8 EA) | 2 |

## Run the pilot

1. Open LOADPLAN and choose **Projects → New project**, then **Cargo → Import orders → Try the three-order pilot**. To test a file upload, download the workbook and use **Choose Excel file**. Check for **4 rows, 3 ready to pack, 1 needing details and 0 errors**, then select **Confirm order import**.
2. Find `WP-103 / 02` under **Saved order lines** and select **Edit order details**. Enter **1.2 × 0.8 × 0.42 m** and **176 kg** gross, then select **Save order details**. This simulates a measured entry for the exercise. The **160 kg** in the workbook is the source estimate.
3. Select **Preview automatic packing** and use a **1,200 mm** width limit, **600 mm** maximum height including bearers and **150 mm** bearer height. Select **Review package contents**, verify four packs and choose **Confirm packages and add to yard**. Start with an empty truck and choose **Balance and load staged cargo**.
4. In **Delivery**, set **Delivery stop** on WP-102 to **Join stop 1 · WP-101**. Open **Preview each unload stop**. Record the remaining packs and side weights after both orders at Demo Site A unload.
5. Open **Delivery → Driver manifest** to check the stop numbers, order references, pack IDs and load status. Select **Print or save as PDF** and save from the phone's print dialog. Ask the driver or colleague to identify both orders and pack IDs for Demo Site A using the manifest alone, then identify the order for Demo Site B.

For physical phone testing on a trusted Wi-Fi network, see [Run locally](../../README.md#run-locally). The pilot project is saved in the phone's browser.

## Browser rehearsal

- The reference truck held all four packs, **413 kg** total. Three pack weights were estimated and the pallet used the simulated measured entry. Initial left/right weights were **216.5 / 196.5 kg**, a **4.8%** difference.
- WP-101 and WP-102 kept separate order references and pack IDs under stop 1. Both could unload there. The two packs left for stop 2 weighed **144 / 88 kg** by side, a **24.1%** difference in the simulation.
- The print sheet contains the three orders, four pack IDs, SKU, load status and source of each weight. A physical-phone run, a saved PDF check and operator timing are still pending.

[Import preview](01-order-import.jpg) · [Load balance](02-load-balance.jpg) · [Grouped unload preview](../screenshots/16-grouped-stops.jpg) · [Driver manifest](../screenshots/17-driver-manifest.jpg) · [390 px package location](../screenshots/19-mobile-locate.jpg)

## Record during the trial

| Measure | Record |
| --- | --- |
| Elapsed time from opening import to driver manifest | ___ min ___ sec |
| Pack IDs requiring manual adjustment and why | ___ |
| Driver can identify both orders and packs at Demo Site A on the first try | Yes / No. Where did they get stuck? ___ |
| Both orders would be delivered during a single stop | Yes / No. Why? ___ |

