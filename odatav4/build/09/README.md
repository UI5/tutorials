---
layout: default
title: OpenUI5 Tutorials
permalink: odatav4/build/09/README.html
---

<nav class="tutorial-breadcrumb"><a href="../../../index.html">UI5 Tutorials</a> <span class="tutorial-breadcrumb-sep">&rsaquo;</span> <a href="../../index.html">OData V4 Tutorial</a></nav>

## Step 9: List-Detail Scenario

In this step we add a detail area with additional information.

### Preview

**A detail area containing information about the selected user is added**

![A list of users with an added detail area](assets/Tut_OD4_Step_9_6e9025b.png "A detail area containing information about the selected user is added")

You can view this step live: [🔗 Live Preview of Step 9](https://ui5.github.io/tutorials/odatav4/build/09/index-cdn.html).

### Coding

You can download the solution for this step here: <span class="ts-only">[📥 Download step 9](https://ui5.github.io/tutorials/odatav4/odatav4-step-09.zip)<span class="lang-suffix"> (TS)</span></span><span class="js-only">[📥 Download step 9](https://ui5.github.io/tutorials/odatav4/odatav4-step-09-js.zip)<span class="lang-suffix"> (JS)</span></span>.

### webapp/controller/App.controller.ts/.js

{% raw %}
```ts
// webapp/controller/App.controller.ts
...
		onDelete(): void {
			const peopleList = this.byId("peopleList") as List;
			const selected = peopleList.getSelectedItem() as ColumnListItem | null;

			if (selected) {
				const context = selected.getBindingContext() as Context;
				const userName = context.getProperty("UserName") as string;
				void context.delete().then(() => {
					MessageToast.show(this._getText("deletionSuccessMessage", [userName]));
				}, (error2: Error & { canceled?: boolean }) => {
					const currentSelected = peopleList.getSelectedItem() as ColumnListItem | null;
					if (currentSelected && context === currentSelected.getBindingContext()) {
						this._setDetailArea(context);
					}
					this._setUIChanges();
					if (error2.canceled) {
						MessageToast.show(this._getText("deletionRestoredMessage", [userName]));
						return;
					}
					MessageBox.error(error2.message + ": " + userName);
				});
				this._setDetailArea();
				this._setUIChanges();
			}
		},
...
		onMessageBindingChange(event: Event): void {
			...
		},

		onSelectionChange(event: Event<{ listItem: ColumnListItem }>): void {
			const listItem = event.getParameter("listItem");
			this._setDetailArea(listItem.getBindingContext() as Context);
		},

...
		_setDetailArea(userContext?: Context): void {
			const detailArea = this.byId("detailArea") as Control;
			const layout = this.byId("defaultLayout") as SplitterLayoutData;
			const searchField = this.byId("searchField") as SearchField;

			if (!detailArea) {
				return; // do nothing during view destruction
			}

			detailArea.setBindingContext(userContext || null);
			// resize view
			detailArea.setVisible(!!userContext);
			layout.setSize(userContext ? "60%" : "100%");
			layout.setResizable(!!userContext);
			searchField.setWidth(userContext ? "40%" : "20%");
		}
```
{% endraw %}

{% raw %}
```js
// webapp/controller/App.controller.js
...
    onDelete() {
      const peopleList = this.byId("peopleList");
      const selected = peopleList.getSelectedItem();
      if (selected) {
        const context = selected.getBindingContext();
        const userName = context.getProperty("UserName");
        void context.delete().then(() => {
          MessageToast.show(this._getText("deletionSuccessMessage", [userName]));
        }, error2 => {
          const currentSelected = peopleList.getSelectedItem();
          if (currentSelected && context === currentSelected.getBindingContext()) {
            this._setDetailArea(context);
          }
          this._setUIChanges();
          if (error2.canceled) {
            MessageToast.show(this._getText("deletionRestoredMessage", [userName]));
            return;
          }
          MessageBox.error(error2.message + ": " + userName);
        });
        this._setDetailArea();
        this._setUIChanges();
      }
    },
...
    onMessageBindingChange(event) {
      ...
    },

    onSelectionChange(event) {
      const listItem = event.getParameter("listItem");
      this._setDetailArea(listItem.getBindingContext());
    },

...
    _setDetailArea(userContext) {
      const detailArea = this.byId("detailArea");
      const layout = this.byId("defaultLayout");
      const searchField = this.byId("searchField");
      if (!detailArea) {
        return; // do nothing during view destruction
      }
      detailArea.setBindingContext(userContext || null);
      // resize view
      detailArea.setVisible(!!userContext);
      layout.setSize(userContext ? "60%" : "100%");
      layout.setResizable(!!userContext);
      searchField.setWidth(userContext ? "40%" : "20%");
    }
```
{% endraw %}

The `onSelectionChange` event handler retrieves the context of the selected list item and passes it to a new `_setDetailArea` function. Within `_setDetailArea`, the given context is passed as binding context for the semantic page detail area.

Afterwards the detail area is made visible and is resized.

The application also needs to close the detail area if its binding context is deleted. If the deleted context is restored after a failed DELETE request, or undeleted via `Context#resetChanges`, it could be shown in the detail area again, unless the user had selected another row in the meantime. Hence, we call `_setDetailArea` without a context once the context gets deleted, and with the restored context in the error handler of the `Context#delete` API. In `_setDetailArea` we resize the view based on the given context in an appropriate way.

### webapp/view/App.view.xml

{% raw %}
```xml
<mvc:View
  controllerName="ui5.tutorial.odatav4.controller.App"
  displayBlock="true"
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:l="sap.ui.layout"
  xmlns:semantic="sap.f.semantic"
  xmlns:f="sap.ui.layout.form"
  xmlns:core="sap.ui.core">
  <Shell>
    <App busy="{appView>/busy}" class="sapUiSizeCompact">
      <pages>
        ...
          <content>
            <l:ResponsiveSplitter defaultPane="defaultPane">
              <l:PaneContainer orientation="Horizontal">
                <l:SplitPane id="defaultPane">
                  <l:layoutData>
                    <l:SplitterLayoutData id="defaultLayout" size="100%" resizable="false"/>
                  </l:layoutData>
                  <Table
                    id="peopleList"
                    growing="true"
                    growingThreshold="10"
                    items="{
                      path: '/People',
                      parameters: {
                        $count: true,
                        $$updateGroupId : 'peopleGroup'
                      }
                    }"
                    mode="SingleSelectLeft"
                    selectionChange=".onSelectionChange">
                    <headerToolbar>
                      ...
                    </headerToolbar>
                    ...
                  </Table>
                </l:SplitPane>
                <l:SplitPane>
                  <!--Details-->
                  <!--remove busy-->
                  <semantic:SemanticPage
                    id="detailArea"
                    visible="false">
                    <semantic:titleHeading>
                      <Title
                        text="{FirstName} {LastName}"
                        level="H2"/>
                    </semantic:titleHeading>
                    <semantic:headerContent>
                        <FlexBox>
                          <VBox>
                            <ObjectAttribute text="{i18n>userNameLabelText}"/>
                            <ObjectAttribute text="{UserName}"/>
                          </VBox>
                          <VBox class="sapUiMediumMarginBegin">
                            <ObjectAttribute text="{i18n>ageLabelText}"/>
                            <ObjectNumber number="{Age}" unit="Years"/>
                          </VBox>
                        </FlexBox>
                    </semantic:headerContent>
                    <semantic:content>
                      <VBox>
                        <FlexBox wrap="Wrap">
                          <f:Form	editable="false">
                            <f:title>
                              <core:Title text="{i18n>addressTitleText}" />
                            </f:title>
                            <f:layout>
                              <f:ResponsiveGridLayout
                                labelSpanXL="3"
                                labelSpanL="3"
                                labelSpanM="3"
                                labelSpanS="12"
                                adjustLabelSpan="false"
                                emptySpanXL="4"
                                emptySpanL="4"
                                emptySpanM="4"
                                emptySpanS="0"
                                columnsXL="1"
                                columnsL="1"
                                columnsM="1"
                                singleContainerFullSize="false" />
                            </f:layout>
                            <f:formContainers>
                              <f:FormContainer>
                                <f:formElements>
                                  <f:FormElement label="{i18n>addressLabelText}">
                                    <f:fields>
                                      <Text text="{HomeAddress/Address}" />
                                    </f:fields>
                                  </f:FormElement>
                                  <f:FormElement label="{i18n>cityLabelText}">
                                    <f:fields>
                                      <Text text="{HomeAddress/City/Name}" />
                                    </f:fields>
                                  </f:FormElement>
                                  <f:FormElement label="{i18n>regionLabelText}">
                                    <f:fields>
                                      <Text text="{HomeAddress/City/Region}" />
                                    </f:fields>
                                  </f:FormElement>
                                  <f:FormElement label="{i18n>countryLabelText}">
                                    <f:fields>
                                      <Text text="{HomeAddress/City/CountryRegion}" />
                                    </f:fields>
                                  </f:FormElement>
                                </f:formElements>
                              </f:FormContainer>
                            </f:formContainers>
                          </f:Form>
                          <f:Form	editable="false">
                            <f:title>
                              <core:Title text="{i18n>bestFriendTitleText}" />
                            </f:title>
                            <f:layout>
                              <f:ResponsiveGridLayout
                                labelSpanXL="3"
                                labelSpanL="3"
                                labelSpanM="3"
                                labelSpanS="12"
                                adjustLabelSpan="false"
                                emptySpanXL="4"
                                emptySpanL="4"
                                emptySpanM="4"
                                emptySpanS="0"
                                columnsXL="1"
                                columnsL="1"
                                columnsM="1"
                                singleContainerFullSize="false" />
                            </f:layout>
                            <f:formContainers>
                              <f:FormContainer>
                                <f:formElements>
                                  <f:FormElement label="{i18n>nameLabelText}">
                                    <f:fields>
                                      <Text text="{BestFriend/FirstName} {BestFriend/LastName}" />
                                    </f:fields>
                                  </f:FormElement>
                                  <f:FormElement label="{i18n>ageLabelText}">
                                    <f:fields>
                                      <Text text="{BestFriend/Age}" />
                                    </f:fields>
                                  </f:FormElement>
                                  <f:FormElement label="{i18n>userNameLabelText}">
                                    <f:fields>
                                      <Text text="{BestFriend/UserName}" />
                                    </f:fields>
                                  </f:FormElement>
                                </f:formElements>
                              </f:FormContainer>
                            </f:formContainers>
                          </f:Form>
                        </FlexBox>
                      </VBox>
                    </semantic:content>
                  </semantic:SemanticPage>
                </l:SplitPane>
              </l:PaneContainer>
            </l:ResponsiveSplitter>
          </content>
          ...
</mvc:View>
```
{% endraw %}

Several new namespaces are added to the `appView`. After the `<content>` and before the `<Table>` tag the first part of the `SplitPane` is added.

We add a detail area after the user table. In the `appView` we add a splitter layout around the existing table. The first `SplitPane` contains the table with all users, and the second one contains the new detail area. It consists of two forms, one for the address information, and the other one for the best friend of the currently selected user. We also add the `onSelectionChange` event handler to the user table.

It is important that all bindings we introduced in the detail area are relative \(property\) bindings, so that we can reuse data of the list. This allows our application to share data like the user name or the age between the user selected in the table and the detail area. This helps to avoid redundant requests and to keep the data between the two areas in sync. Editing a property in the user table will thus automatically be reflected in the detail area as well.

One of the most vital parts of the data reuse functionality is the usage of the `autoExpandSelect` binding parameter. It permits us to put a tailored `$select` clause in the `GET` request, so that only missing properties are requested for display in the detail area.

### webapp/i18n/i18n.properties

{% raw %}
```ini
...
# Detail Area
#XTIT: Title for Address
addressTitleText=Address

#XFLD: Label for Address
addressLabelText=Address

#XFLD: Label for City
cityLabelText=City

#XFLD: Label for Region
regionLabelText=Region

#XFLD: Label for Country
countryLabelText=Country

#XTIT: Title for Best Friend
bestFriendTitleText=Best Friend

#XFLD: Label for Best Friend Name
nameLabelText=Name

```
{% endraw %}

We add the missing texts to the properties file.

***

**Next:** [Step 10: Enable Data Reuse](../10/index.html)

**Previous:** [Step 8: OData Operations](../08/index.html)

***

**Related Information**

[Data Reuse](https://sdk.openui5.org/topic/648e360fa22d46248ca783dc6eb44531 "The OData V4 model keeps data with respect to bindings, which allows different views on the same data, but also means that data is not automatically shared between bindings. There are mechanisms for sharing data to avoid redundant requests and to keep the same data in different controls in sync.")
