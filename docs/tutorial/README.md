# LOADPLAN customer quick start

**English** · [简体中文](README.zh-CN.md) · [Watch the English walkthrough](loadplan-quick-start-en.mp4)

Use the built-in sample to practise importing an order, confirming packages, planning the load and preparing labels. Select **中文** in the header to switch to Chinese. On a phone, use the bottom navigation and tap **Show truck** in Cargo to open the scene.

To run a different delivery, select **Projects → New project**. On a narrow screen, open **Projects** from the title bar. Choose an order in the tree or table to view its packages and highlight them in 3D.

## 1. Set up the truck

Open **Vehicles** and choose a crane truck or flatbed. Enter the actual deck dimensions, overall height limit and rated payload. Add the registration plate under **Brand & identification**. Set the input units before entering measurements.

[Vehicle setup screenshot](screenshots/08-vehicle-setup.jpg)

## 2. Bring in an order

Open **Cargo → Import orders → Try the sample order**, or select your own `.xlsx` file. Check the worksheet, header row, column mapping and source quantities before selecting **Confirm order import**. Use **Edit order details** for lines marked **Needs details**. For example, enter the cut lengths and counts for timber sold by the linear metre, or the measured dimensions and gross weight of a pallet. To enter a package manually, use **Cargo → Add package**.

[Excel import screenshot](screenshots/02-excel-import.jpg) · [Sample workbook](../../public/examples/order-import-demo.xlsx)

## 3. Confirm packages

Select **Preview automatic packing**, check the width, height and bearer settings, then open **Review package contents**. Confirm the SKU quantities, dimensions, weight source, bearers and customer requirements. Select compatible packs for the same delivery to combine them. Use **Hold for warehouse review** when an item needs confirmation. Select **Confirm packages and add to yard** when the eligible packs are ready.

[Package confirmation screenshot](screenshots/03-package-review.jpg)

## 4. Load and check the truck

To practise loading the imported sample onto an empty deck, first use **Delivery → Unload next package by stop** until the built-in example cargo is off the truck. Then drag staged packages from the list or double-click a package to try an automatic position. On a phone, you can double-tap. Use **Balance and load staged cargo** to try a batch layout. Compare the left and right weights and check which packages remain in the yard. In the video, four of five staged packages fit and the resulting difference is above the planning target.

[Staging yard screenshot](screenshots/04-staging-yard.jpg) · [Load balance screenshot](screenshots/05-load-and-balance.jpg)

## 5. Check stops and review the plan

When several orders share one delivery visit, open **Delivery** and select **Join stop** in the order's **Delivery stop** field. Open **Driver manifest** to confirm the address, references and pack IDs. In the team build use **Publish to drivers** after checking the plan.

Open **Delivery** to reorder records and add driver notes. Two orders at the same address can remain separate. Expand **Preview each unload stop** to see which packages can unload, which are blocked or still in the yard, and the remaining side weights. Open **Review** to inspect layout and weight warnings. The driver or loader still needs to verify axle loads, bearing capacity, restraints and lifting against the actual truck and site conditions.

[Unload preview screenshot](screenshots/06-unload-preview.jpg) · [Plan review screenshot](screenshots/09-plan-review.jpg)

## 6. Print and save

Filter **Cargo** by order, select **Preview package labels**, then choose **Print package labels**. Use **Print load manifest** from the header to prepare the driver's copy. Choose **Export plan** to save a JSON backup you can restore with **Import plan**.

[Package labels screenshot](screenshots/07-package-labels.jpg)

## Where is the plan name?

In the top bar, select **Rename** beside the plan name, enter the new name and choose **Save name**. The current browser saves the change, and the new name appears on the load manifest and in exported plans.

[Workspace screenshot](screenshots/01-workspace.jpg)
