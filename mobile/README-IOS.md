# Fisso & Fisso Partner — iOS App Store Build Guide

Both iOS apps are completely separate Capacitor projects so **Fisso** (customers) and **Fisso Partner** (shop owners) never share icons, bundle IDs, or push tokens:

| App | Folder | Bundle ID | Live URL |
| :--- | :--- | :--- | :--- |
| **Fisso** | `mobile/fisso-customer` | `in.vabnex.fisso` | `https://fissofish.in/` |
| **Fisso Partner** | `mobile/fisso-partner` | `in.vabnex.fisso.partner` | `https://fissofish.in/partner` |

## 1. Install Prerequisites on Your Mac (One Time)
1. Install **Xcode** from the Mac App Store (free) and open it once.
2. Connect your iPhone via USB cable, unlock it, tap **Trust**, then enable:
   **iPhone → Settings → Privacy & Security → Developer Mode → ON** (restart iPhone).
3. Run:
   ```bash
   chmod +x mobile/setup-ios.sh
   ./mobile/setup-ios.sh
   ```

## 2. Add Required `Info.plist` Permission Descriptions in Xcode
Open `ios/App/App/Info.plist` in **both** Xcode projects and add:

### Fisso (`in.vabnex.fisso`)
- `NSLocationWhenInUseUsageDescription`: `Used to show nearby Fisso partner fish shops, calculate delivery distance/ETA, and set your delivery pin.`
- `NSCameraUsageDescription`: `Optional: take photos for payment screenshots or freshness quality claims.`
- `NSPhotoLibraryUsageDescription`: `Optional: select payment proof screenshots or claim photos from your gallery.`

### Fisso Partner (`in.vabnex.fisso.partner`)
- `NSLocationWhenInUseUsageDescription`: `Sets your shop's exact GPS pin for customer distance, ETA, and rider pickup.`
- `NSCameraUsageDescription`: `Snap fish catalog photos, sealed-parcel proof photos, and UPI QR images.`
- `NSPhotoLibraryUsageDescription`: `Choose fish catalog photos, shop photos, or UPI QR images from your gallery.`

## 3. Run on Your Connected iPhone (Free Testing)
1. In Xcode select **App** target → **Signing & Capabilities** → check **Automatically manage signing** → pick your **Team** (your free Apple ID works for personal iPhone testing!).
2. Choose your connected **iPhone** from the device dropdown at top.
3. Click **▶ Run**.

## 4. Publish to Apple App Store (\$99/year Apple Developer Program)
- Enable **Push Notifications** capability in Xcode (requires paid Apple Developer Program).
- Verify in-app **Delete My Account** works in both apps (**Guideline 5.1.1(v)** — already built at `/permissions` and `Partner → Shop → Staff & Team`!).
- Take screenshots directly on your iPhone (6.7" / 6.9" display).
- Choose **Product → Archive** → **Distribute App → App Store Connect**.
