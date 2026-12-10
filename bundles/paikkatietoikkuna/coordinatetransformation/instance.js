import React from 'react';
import { BasicBundleInstance } from 'oskari-ui/BasicBundleInstance';
import { MAP, ID_PREFIX } from './constants';
import { coordinateToMarker } from './helper';
import { ViewHandler } from './handler/ViewHandler';
import { FlyoutView } from './view/FlyoutContent';
import { MenuItem } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItem';
import { MenuItemFlyout } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemActivationResult';

const BUNDLE_NAME = 'coordinatetransformation';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';

export class CoordinateTransformationInstance extends BasicBundleInstance {
    constructor () {
        super(BUNDLE_NAME);
        this.loc = Oskari.getMsg.bind(null, BUNDLE_NAME);
        this.mapSelection = null;
        this.tempCoords = []; // {id, x, y, ?label?}
        this.handler = null;
        this.keepStateOnClose = false;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
        this.eventHandlers = {
            'MapClickedEvent': (event) => {
                if (this.mapSelection !== MAP.ADD) {
                    return;
                }
                const { lon, lat } = event.getLonLat();
                // This assumes lon first (3067)
                const coord = {
                    x: parseInt(lon),
                    y: parseInt(lat),
                    z: 0,
                    id: ID_PREFIX + Oskari.getSeq(this.getName()).nextVal()
                };
                this.tempCoords.push(coord);
                const marker = coordinateToMarker(coord, true);
                this.getSandbox().postRequestByName('MapModulePlugin.AddMarkerRequest', [marker, coord.id]);
            },
            'MarkerClickEvent': (event) => {
                if (this.mapSelection !== MAP.REMOVE) {
                    return;
                }
                const id = event.getID();
                if (!id.startsWith(ID_PREFIX)) {
                    return;
                }
                this.tempCoords = this.tempCoords.filter(coord => coord.id !== id);
                // TODO: add some check that we remove only own markers => id starts with prefix etc
                this.getSandbox().postRequestByName('MapModulePlugin.RemoveMarkersRequest', [id]);
            }
        };
    }

    start (sandbox) {
        super.start(sandbox);
        if (this.conf?.stateful === true) {
            sandbox.registerAsStateful(this.mediator.bundleId, this);
        }
        this.registerMenuItem();
        this.afterStart(sandbox);
    }

    afterStart (sandbox) {
        if (!this.mainNavigationService) {
            return;
        }
        Object.keys(this.eventHandlers)
            .forEach((eventName) => this.on(eventName, this.eventHandlers[eventName]));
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
        return this.loc('title');
    }

    getDescription () {
        return this.loc('desc');
    }

    registerMenuItem () {
        this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
        if (!this.mainNavigationService) {
            Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
            return;
        }
        this.handler = new ViewHandler(this, this.loc, this.conf || {});
        this.handler.addStateListener(() => this.updateFlyout());
        this.flyout = new MenuItemFlyout({
            extension: this,
            service: this.mainNavigationService,
            id: this.mediator.bundleId,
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
        this.handler = null;
        this.menuItem = null;
        this.mainNavigationService = null;
        return result;
    }

    createMenuItem () {
        return new MenuItem({
            bundleId: this.mediator.bundleId,
            sortOrder: 85,
            name: this.getTitle(),
            tooltip: this.getDescription(),
            setActive: (isActive) => {
                if (!isActive) {
                    const result = this.flyout.close();
                    this.onFlyoutClosed();
                    return result;
                }
                const result = this.flyout.open(this.getTitle(), (
                    <FlyoutView
                        state={this.handler.getState()}
                        controller={this.handler.getController()}/>
                ));
                if (result === MenuItemActivationResult.OK) {
                    this.getSandbox().postRequestByName('DisableMapKeyboardMovementRequest');
                }
                return result;
            }
        });
    }

    onFlyoutClosed () {
        if (!this.keepStateOnClose) {
            this.handler?.onFlyoutClose();
        }
        this.getSandbox().postRequestByName('EnableMapKeyboardMovementRequest');
    }

    updateFlyout () {
        this.flyout?.update(this.getTitle(), (
            <FlyoutView
                state={this.handler.getState()}
                controller={this.handler.getController()}/>
        ));
    }

    toggleFlyout (visible) {
        if (!this.mainNavigationService) {
            return;
        }
        this.keepStateOnClose = !visible;
        this.mainNavigationService.setActive(this.menuItem.getMenuItemId(), visible);
        this.keepStateOnClose = false;
    }

    setMapSelectionMode (mode) {
        const stopped = !mode;
        this.getSandbox().postRequestByName('MapModulePlugin.GetFeatureInfoActivationRequest', [stopped]);
        if (stopped) {
            this.setMapCoordinates([]);
        }
        this.mapSelection = mode;
    }

    getMapCoordinates () {
        // remove id
        return this.tempCoords.map(({ x, y, z }) => ({ x, y, z }));
    }

    setMapCoordinates (coords) {
        // Remove previous
        this.tempCoords.forEach(({ id }) => this.getSandbox().postRequestByName('MapModulePlugin.RemoveMarkersRequest', [id]));
        this.tempCoords = [];

        this.tempCoords = coords.map(coord => ({ ...coord, id: ID_PREFIX + Oskari.getSeq(this.getName()).nextVal() }));
        this.tempCoords.forEach(coord => {
            const marker = coordinateToMarker(coord);
            this.getSandbox().postRequestByName('MapModulePlugin.AddMarkerRequest', [marker, coord.id]);
        });
    }
}
