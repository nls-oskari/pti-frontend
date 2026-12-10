import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import { InspireView } from './view/InspireView';
import { MenuItem } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItem';
import { MenuItemFlyout } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemActivationResult';

const BUNDLE_NAME = 'inspire';
const MENU_ITEM_ID = 'inspire-item';
const FLYOUT_MAX_WIDTH = '44em';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';

export class InspireInstance extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_NAME);
        this.loc = Oskari.getMsg.bind(null, BUNDLE_NAME);
        this.inspireView = null;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    }

    start (sandbox) {
        super.start(sandbox);
        if (this.conf?.stateful === true) {
            sandbox.registerAsStateful(this.mediator.bundleId, this);
        }
        this.registerMenuItem();
    }

    stop () {
        const result = this.unregisterMenuItem();
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        this.getSandbox().unregisterStateful(this.mediator.bundleId);
        super.stop();
    }

    getTitle () {
        return this.loc('tile.title');
    }

    registerMenuItem () {
        this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
        if (!this.mainNavigationService) {
            Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
            return;
        }
        this.inspireView = new InspireView(this);
        this.flyout = new MenuItemFlyout({
            extension: this,
            service: this.mainNavigationService,
            id: this.mediator.bundleId,
            maxWidth: FLYOUT_MAX_WIDTH,
            onClose: () => this.menuItem?.onClose?.()
        });
        this.menuItem = this.createMenuItem();
        this.mainNavigationService.addMenuItem(this.menuItem);
    }

    unregisterMenuItem () {
        if (!this.mainNavigationService) {
            return MenuItemActivationResult.OK;
        }
        const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
        if (result !== MenuItemActivationResult.OK) {
            return result;
        }
        this.flyout.close();
        this.flyout = null;
        this.inspireView = null;
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        return new MenuItem({
            id: MENU_ITEM_ID,
            sortOrder: 87,
            name: this.getTitle(),
            tooltip: this.getTitle(),
            setActive: (isActive) => isActive
                ? this.flyout.open(this.getTitle(), this.inspireView.getContent())
                : this.flyout.close()
        });
    }
}
