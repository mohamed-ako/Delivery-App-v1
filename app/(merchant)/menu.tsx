import * as ImagePicker from "expo-image-picker";
import { AlertTriangle, CheckCircle2, Clock, Edit2, Image as ImageIcon, Layers, Percent, Plus, Trash2, XCircle } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Alert, Image, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { addProductToMenuThunk, deleteProductFromMenuThunk, updateProductInMenuThunk } from "../../src/store/merchantSlice";
import { AppDispatch, RootState } from "../../src/store/store";

// Simple unique ID generator
const generateId = () => {
    return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
};

interface CustomOptionValue {
    name: string;
    price: number;
}

interface ProductCustomizationField {
    id: string;
    groupName: string;
    type: 'RADIO' | 'CHECKBOX';
    items: CustomOptionValue[];
}

export default function MenuManagementView() {
    const dispatch = useDispatch<AppDispatch>();
    const currentUser = useSelector((state: RootState) => state.auth.user) || { id: "dev_sandbox_merchant" };
    const myStore = useSelector((state: RootState) => state.merchant.stores.find(s => s.ownerId === currentUser.id));

    const [editingProductId, setEditingProductId] = useState<string | null>(null);

    // Product fields
    const [name, setName] = useState("");
    const [price, setPrice] = useState("");
    const [description, setDescription] = useState("");
    const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
    const [existingImageFilename, setExistingImageFilename] = useState("");

    // Discount
    const [showDiscount, setShowDiscount] = useState(false);
    const [oldPrice, setOldPrice] = useState("");

    // Availability
    const [isAlwaysAvailable, setIsAlwaysAvailable] = useState(true);
    const [availableFromTime, setAvailableFromTime] = useState("08:00");
    const [availableUntilTime, setAvailableUntilTime] = useState("23:00");

    // Options
    const [options, setOptions] = useState<ProductCustomizationField[]>([]);
    const [newGroupTitle, setNewGroupTitle] = useState("");
    const [newGroupIsRequired, setNewGroupIsRequired] = useState(false);
    const [newGroupIsMultiSelect, setNewGroupIsMultiSelect] = useState(false);

    // FIXED: Dictionary state to track individual input values per option group container
    const [groupInputs, setGroupInputs] = useState<Record<string, { name: string; price: string }>>({});

    // FIXED: Turned categories state tracking into a multi-select array strings platform
    const [categories, setCategories] = useState<string[]>(['standard', 'pizza', 'drinks', 'desserts', 'new', 'deal']);
    const [selectedTags, setSelectedTags] = useState<string[]>(['standard']);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState("");

    // Load existing categories from store menu tags
    useEffect(() => {
        if (myStore && myStore.menu) {
            const allTags = myStore.menu.flatMap(item => item.tags || []);
            const uniqueTags = Array.from(new Set([...categories, ...allTags]));
            if (uniqueTags.length > 0) {
                setCategories(uniqueTags);
            }
        }
    }, [myStore]);

    const resetFormState = () => {
        setEditingProductId(null);
        setName("");
        setPrice("");
        setDescription("");
        setSelectedImageUri(null);
        setExistingImageFilename("");
        setShowDiscount(false);
        setOldPrice("");
        setIsAlwaysAvailable(true);
        setAvailableFromTime("08:00");
        setAvailableUntilTime("23:00");
        setOptions([]);
        setNewGroupTitle("");
        setNewGroupIsRequired(false);
        setNewGroupIsMultiSelect(false);
        setGroupInputs({});
        setSelectedTags(['standard']);
    };

    // ===== Image Picker =====
    const handlePickImage = async () => {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            Alert.alert("Permission Required", "Access to storage permissions is required.");
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });
        if (!result.canceled && result.assets && result.assets[0].uri) {
            setSelectedImageUri(result.assets[0].uri);
        }
    };

    // ===== Options Management =====
    const handleAddOptionsGroup = () => {
        if (!newGroupTitle.trim()) {
            Alert.alert("Input Needed", "Please fill out an options structure group header label.");
            return;
        }

        if (options.some(g => g.groupName.toLowerCase() === newGroupTitle.trim().toLowerCase())) {
            Alert.alert("Duplicate", "An option group with this name already exists.");
            return;
        }

        let determinedType: 'RADIO' | 'CHECKBOX' = 'RADIO';
        if (newGroupIsRequired && newGroupIsMultiSelect) determinedType = 'CHECKBOX';
        else if (newGroupIsRequired) determinedType = 'RADIO';
        else if (newGroupIsMultiSelect) determinedType = 'CHECKBOX';

        const freshGroup: ProductCustomizationField = {
            id: generateId(),
            groupName: newGroupTitle.trim(),
            type: determinedType,
            items: []
        };

        setOptions([...options, freshGroup]);
        setNewGroupTitle("");
        setNewGroupIsRequired(false);
        setNewGroupIsMultiSelect(false);
    };

    const handleRemoveOptionsGroup = (groupId: string) => {
        Alert.alert(
            "Remove Option Group",
            "This will remove the entire option group and all its items. Continue?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: () => {
                        setOptions(options.filter(group => group.id !== groupId));
                        setGroupInputs(prev => {
                            const copy = { ...prev };
                            delete copy[groupId];
                            return copy;
                        });
                    }
                }
            ]
        );
    };

    const handleAddItemToGroup = (groupId: string) => {
        const currentInput = groupInputs[groupId] || { name: "", price: "" };

        if (!currentInput.name.trim() || !currentInput.price.trim()) {
            Alert.alert("Input Needed", "Item modifier elements require designated title structures and adjustment weights.");
            return;
        }

        const parsedPrice = Number(currentInput.price.trim());
        if (isNaN(parsedPrice)) {
            Alert.alert("Validation Error", "Price modifier must be a valid number.");
            return;
        }

        const group = options.find(g => g.id === groupId);
        if (group && group.items.some(item => item.name.toLowerCase() === currentInput.name.trim().toLowerCase())) {
            Alert.alert("Duplicate", "An option with this name already exists in this group.");
            return;
        }

        setOptions(options.map(group => {
            if (group.id === groupId) {
                return {
                    ...group,
                    items: [...group.items, { name: currentInput.name.trim(), price: parsedPrice }]
                };
            }
            return group;
        }));

        // Reset ONLY this individual group's text input state values
        setGroupInputs(prev => ({
            ...prev,
            [groupId]: { name: "", price: "" }
        }));
    };

    const handleRemoveItemFromGroup = (groupId: string, itemIndex: number) => {
        setOptions(options.map(group => {
            if (group.id === groupId) {
                const updatedItems = group.items.filter((_, index) => index !== itemIndex);
                return {
                    ...group,
                    items: updatedItems
                };
            }
            return group;
        }));
    };

    // ===== Category Management =====
    const handleToggleTagSelection = (tag: string) => {
        if (selectedTags.includes(tag)) {
            // Keep at least one tag selected if preferred
            setSelectedTags(selectedTags.filter(t => t !== tag));
        } else {
            setSelectedTags([...selectedTags, tag]);
        }
    };

    const handleAddCategory = () => {
        if (!newCategoryName.trim()) {
            Alert.alert("Input Needed", "Please enter a category name.");
            return;
        }
        const cleanedName = newCategoryName.trim().toLowerCase();
        if (categories.includes(cleanedName)) {
            Alert.alert("Duplicate", "This category already exists.");
            return;
        }
        setCategories([...categories, cleanedName]);
        setSelectedTags([...selectedTags, cleanedName]);
        setNewCategoryName("");
        setShowCategoryModal(false);
    };

    // ===== Edit Product =====
    const startEditingProduct = (item: any) => {
        setEditingProductId(item._id || item.id);
        setName(item.name);
        setPrice(String(item.price));
        setDescription(item.description || "");
        setExistingImageFilename(item.image || "");
        setSelectedImageUri(null);
        setShowDiscount(item.showDiscount || false);
        setOldPrice(item.oldPrice ? String(item.oldPrice) : "");
        setIsAlwaysAvailable(item.isAlwaysAvailable !== undefined ? item.isAlwaysAvailable : true);
        setAvailableFromTime(item.availableFromTime || "08:00");
        setAvailableUntilTime(item.availableUntilTime || "23:00");

        if (item.tags && item.tags.length > 0) {
            setSelectedTags(item.tags);
        } else {
            setSelectedTags(['standard']);
        }

        if (item.options) {
            const rawOptions = typeof item.options === "string" ? JSON.parse(item.options) : item.options;
            const normalizedOptions = (rawOptions || []).map((oldGroup: any) => {
                let type: 'RADIO' | 'CHECKBOX' = 'RADIO';
                if (oldGroup.type === 'CHECKBOX' || oldGroup.type === 'required-multiple' || oldGroup.type === 'optional-multiple') {
                    type = 'CHECKBOX';
                } else if (oldGroup.type === 'RADIO' || oldGroup.type === 'required-single' || oldGroup.type === 'optional-single') {
                    type = 'RADIO';
                }
                if (oldGroup.isRequired && oldGroup.isMultiSelect) type = 'CHECKBOX';
                else if (oldGroup.isRequired) type = 'RADIO';
                else if (oldGroup.isMultiSelect) type = 'CHECKBOX';

                return {
                    id: oldGroup.id || generateId(),
                    groupName: oldGroup.groupName || oldGroup.title || "Options",
                    type: type,
                    items: (oldGroup.items || oldGroup.values || []).map((sub: any) => ({
                        name: sub.name || "",
                        price: sub.price !== undefined ? Number(sub.price) : Number(sub.priceModifier) || 0
                    }))
                };
            });
            setOptions(normalizedOptions);
        } else {
            setOptions([]);
        }
    };

    const sanitizeOptions = (opts: ProductCustomizationField[]): ProductCustomizationField[] => {
        return opts.filter(group => group.groupName && group.groupName.trim() !== "" && group.type);
    };

    // ===== Validate and Save =====
    const handleSaveOrUpdateProduct = () => {
        if (!myStore) return;
        if (!name || !price) {
            Alert.alert("Validation Error", "Title and Active Base Price parameters cannot be blank.");
            return;
        }

        const cleanedOptions = sanitizeOptions(options);
        if (cleanedOptions.length !== options.length) {
            Alert.alert("Invalid Options", "Some option groups were missing a name or type and have been removed.");
            setOptions(cleanedOptions);
        }

        const formData = new FormData();
        formData.append("name", name);
        formData.append("price", price);
        formData.append("description", description);
        formData.append("showDiscount", String(showDiscount));
        formData.append("oldPrice", showDiscount && oldPrice ? oldPrice : "");
        formData.append("isAlwaysAvailable", String(isAlwaysAvailable));
        formData.append("availableFromTime", isAlwaysAvailable ? "" : availableFromTime);
        formData.append("availableUntilTime", isAlwaysAvailable ? "" : availableUntilTime);

        const backendOptions = cleanedOptions.map(group => ({
            groupName: group.groupName.trim(),
            type: group.type,
            values: group.items.map(item => ({
                name: item.name.trim(),
                price: Number(item.price) || 0
            }))
        }));
        formData.append("options", JSON.stringify(backendOptions));

        // FIXED: Committing multi-select tags list straight to your server payload boundary
        formData.append("tags", JSON.stringify(selectedTags));

        if (selectedImageUri) {
            const filename = selectedImageUri.split("/").pop() || "product.jpg";
            const match = /\.(\w+)$/.exec(filename);
            const type = match ? `image/${match[1]}` : `image/jpeg`;

            formData.append("image", {
                uri: selectedImageUri,
                name: filename,
                type: type
            } as any);
        } else if (editingProductId) {
            formData.append("image", existingImageFilename);
        } else {
            Alert.alert("Validation Error", "Please provide a valid asset configuration photo.");
            return;
        }

        const shopIdentifier = myStore.id || (myStore as any)._id;

        if (editingProductId) {
            dispatch(updateProductInMenuThunk({ shopId: shopIdentifier, productId: editingProductId, formData }))
                .unwrap()
                .then(() => {
                    Alert.alert("Updated", "Product metadata rows altered successfully.");
                    resetFormState();
                })
                .catch((err) => Alert.alert("Error Updating", err));
        } else {
            dispatch(addProductToMenuThunk({ shopId: shopIdentifier, formData }))
                .unwrap()
                .then(() => {
                    Alert.alert("Added", "Product appended to menu catalog configuration rows.");
                    resetFormState();
                })
                .catch((err) => Alert.alert("Error Creating", err));
        }
    };

    const handleToggleActiveStatus = (item: any) => {
        if (!myStore) return;
        const shopIdentifier = myStore.id || (myStore as any)._id;
        const productIdentifier = item._id || item.id;
        const targetNextStatus = item.isAvailable !== false ? "false" : "true";

        const formData = new FormData();
        formData.append("name", item.name);
        formData.append("price", String(item.price));
        formData.append("description", item.description || "");
        formData.append("image", item.image || "");
        formData.append("isAvailable", targetNextStatus);

        dispatch(updateProductInMenuThunk({
            shopId: shopIdentifier,
            productId: productIdentifier,
            formData
        }))
            .unwrap()
            .catch((err) => Alert.alert("Status Shift Error", err));
    };

    const handleDeleteProduct = (productId: string) => {
        if (!myStore) return;
        const targetShopId = myStore.id || (myStore as any)._id;
        Alert.alert("Confirm Discard", "Permanently remove item row configuration sequence?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete", style: "destructive", onPress: () => {
                    dispatch(deleteProductFromMenuThunk({ shopId: targetShopId, productId }))
                        .unwrap()
                        .then(() => Alert.alert("Success", "Catalog segment removed cleanly."))
                        .catch(err => Alert.alert("Delete Failed", err));
                }
            }
        ]);
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
            <View style={[styles.card, editingProductId ? styles.editingCardBorder : null]}>
                <Text style={styles.headerTitle}>{editingProductId ? "Modify Existing Product Matrix" : "Add New Menu Item"}</Text>

                {/* Multi-Select Tag UI Implementation */}
                <View style={styles.categoryContainer}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <Text style={styles.subLabel}>Product Tags (Select Multiple)</Text>
                        <TouchableOpacity onPress={() => setShowCategoryModal(true)}>
                            <Text style={{ color: "#3182ce", fontSize: 12, fontWeight: "600" }}>+ Custom Tag</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalPillsContainer}>
                        {categories.map((cat) => {
                            const isSelected = selectedTags.includes(cat);
                            return (
                                <TouchableOpacity
                                    key={cat}
                                    style={[styles.tagPill, isSelected ? styles.tagPillActive : null]}
                                    onPress={() => handleToggleTagSelection(cat)}
                                >
                                    <Text style={[styles.tagPillText, isSelected ? styles.tagPillTextActive : null]}>
                                        {cat.toUpperCase()} {isSelected ? "✓" : ""}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>

                <TextInput style={styles.input} placeholder="Product Title" value={name} onChangeText={setName} placeholderTextColor="#a0aec0" />
                <TextInput style={styles.input} placeholder="Active Price (DH)" value={price} onChangeText={setPrice} keyboardType="numeric" placeholderTextColor="#a0aec0" />
                <TextInput style={styles.input} placeholder="Item Description" value={description} onChangeText={setDescription} placeholderTextColor="#a0aec0" />

                <TouchableOpacity style={styles.imagePickerButton} onPress={handlePickImage}>
                    {selectedImageUri ? (
                        <Image source={{ uri: selectedImageUri }} style={styles.formImagePreview} />
                    ) : editingProductId && existingImageFilename ? (
                        <Image source={{ uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${existingImageFilename}` }} style={styles.formImagePreview} />
                    ) : (
                        <View style={styles.pickerPlaceholderContainer}>
                            <ImageIcon size={20} color="#718096" />
                            <Text style={styles.imagePickerText}>Select Product Photo</Text>
                        </View>
                    )}
                </TouchableOpacity>

                <View style={styles.toggleRow}>
                    <View style={styles.toggleLabelBlock}>
                        <Percent size={16} color="#e67e22" />
                        <Text style={styles.toggleLabelText}>Apply Strike-through Discount</Text>
                    </View>
                    <Switch value={showDiscount} onValueChange={setShowDiscount} trackColor={{ true: "#e67e22", false: "#cbd5e0" }} />
                </View>

                {showDiscount && (
                    <TextInput style={[styles.input, styles.indentInput]} placeholder="Original Price Before Discount (DH)" value={oldPrice} onChangeText={setOldPrice} keyboardType="numeric" placeholderTextColor="#a0aec0" />
                )}

                <View style={styles.toggleRow}>
                    <View style={styles.toggleLabelBlock}>
                        <Clock size={16} color="#e67e22" />
                        <Text style={styles.toggleLabelText}>Available 24/7 Always</Text>
                    </View>
                    <Switch value={isAlwaysAvailable} onValueChange={setIsAlwaysAvailable} trackColor={{ true: "#e67e22", false: "#cbd5e0" }} />
                </View>

                {!isAlwaysAvailable && (
                    <View style={styles.timeScheduleBlock}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={styles.subLabel}>Serving From</Text>
                            <TextInput style={styles.input} placeholder="08:00" value={availableFromTime} onChangeText={setAvailableFromTime} placeholderTextColor="#a0aec0" maxLength={5} />
                        </View>
                        <View style={{ flex: 1, marginLeft: 8 }}>
                            <Text style={styles.subLabel}>Serving Until</Text>
                            <TextInput style={styles.input} placeholder="23:00" value={availableUntilTime} onChangeText={setAvailableUntilTime} placeholderTextColor="#a0aec0" maxLength={5} />
                        </View>
                    </View>
                )}

                {/* Options Section */}
                <View style={styles.optionsSectionDivider}>
                    <View style={styles.toggleLabelBlock}>
                        <Layers size={16} color="#3182ce" />
                        <Text style={[styles.toggleLabelText, { color: "#3182ce" }]}>Product Customizations & Extras</Text>
                    </View>

                    {options.map((grp) => {
                        // Extract localized values explicitly for this group ID container matrix row block
                        const inputs = groupInputs[grp.id] || { name: "", price: "" };

                        return (
                            <View key={grp.id} style={styles.optionGroupWrapperCard}>
                                <View style={styles.optionGroupHeaderRow}>
                                    <Text style={styles.optionGroupHeaderText}>
                                        {grp.groupName}
                                        {grp.type === 'RADIO' && " • Choose one"}
                                        {grp.type === 'CHECKBOX' && " • Select multiple"}
                                    </Text>
                                    <TouchableOpacity onPress={() => handleRemoveOptionsGroup(grp.id)}>
                                        <Trash2 size={14} color="#e53e3e" />
                                    </TouchableOpacity>
                                </View>

                                {grp.items.map((subItem, idx) => (
                                    <View key={idx} style={styles.optionItemRow}>
                                        <Text style={styles.optionItemBadgeRow}>
                                            • {subItem.name} (+{subItem.price} DH)
                                        </Text>
                                        <TouchableOpacity onPress={() => handleRemoveItemFromGroup(grp.id, idx)}>
                                            <XCircle size={14} color="#e53e3e" />
                                        </TouchableOpacity>
                                    </View>
                                ))}

                                <View style={styles.subItemFormRow}>
                                    <TextInput
                                        style={[styles.input, { flex: 2, marginBottom: 0, marginRight: 6 }]}
                                        placeholder="Extra Name"
                                        value={inputs.name}
                                        onChangeText={(text) => setGroupInputs(prev => ({
                                            ...prev,
                                            [grp.id]: { ...prev[grp.id] || { name: "", price: "" }, name: text }
                                        }))}
                                        placeholderTextColor="#a0aec0"
                                    />
                                    <TextInput
                                        style={[styles.input, { flex: 1, marginBottom: 0, marginRight: 6 }]}
                                        placeholder="+ Price"
                                        keyboardType="numeric"
                                        value={inputs.price}
                                        onChangeText={(text) => setGroupInputs(prev => ({
                                            ...prev,
                                            [grp.id]: { ...prev[grp.id] || { name: "", price: "" }, price: text }
                                        }))}
                                        placeholderTextColor="#a0aec0"
                                    />
                                    <TouchableOpacity style={styles.miniPlusBtn} onPress={() => handleAddItemToGroup(grp.id)}>
                                        <Plus size={14} color="#fff" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })}

                    <View style={styles.addNewGroupCardContainer}>
                        <TextInput
                            style={[styles.input, { marginBottom: 6 }]}
                            placeholder="Option Group Title (e.g., Select Size)"
                            value={newGroupTitle}
                            onChangeText={setNewGroupTitle}
                            placeholderTextColor="#a0aec0"
                        />
                        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4, marginTop: 4 }}>
                            <View style={{ flexDirection: "row", alignItems: "center" }}>
                                <Text style={{ fontSize: 11, color: "#718096", marginRight: 4 }}>Obligatory?</Text>
                                <Switch value={newGroupIsRequired} onValueChange={setNewGroupIsRequired} trackColor={{ true: "#3182ce", false: "#cbd5e0" }} />
                            </View>
                            <View style={{ flexDirection: "row", alignItems: "center" }}>
                                <Text style={{ fontSize: 11, color: "#718096", marginRight: 4 }}>Multi-Select?</Text>
                                <Switch value={newGroupIsMultiSelect} onValueChange={setNewGroupIsMultiSelect} trackColor={{ true: "#3182ce", false: "#cbd5e0" }} />
                            </View>
                            <TouchableOpacity style={styles.groupAddActionBtn} onPress={handleAddOptionsGroup}>
                                <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>Add Group</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                <TouchableOpacity style={[styles.addButton, editingProductId ? styles.saveEditBtn : null]} onPress={handleSaveOrUpdateProduct}>
                    <Plus size={18} color="#fff" />
                    <Text style={styles.addBtnText}>{editingProductId ? "Update Product Configuration" : "Commit Product Blueprint"}</Text>
                </TouchableOpacity>

                {editingProductId && (
                    <TouchableOpacity style={styles.cancelEditBtn} onPress={resetFormState}>
                        <XCircle size={16} color="#718096" />
                        <Text style={styles.cancelEditText}>Cancel Modification</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Menu List Container */}
            {myStore && myStore.menu && myStore.menu.length > 0 && (
                <View style={{ marginTop: 24, paddingHorizontal: 16 }}>
                    <Text style={styles.headerTitle}>Active Menu Inventory ({myStore.menu.length})</Text>
                    {myStore.menu.map((item, index) => {
                        const computedItemKey = item._id ? String(item._id) : item.id ? String(item.id) : `fallback-key-${index}`;
                        const productIdentifier = item._id || item.id;

                        let structuredOptions: ProductCustomizationField[] = [];
                        if (item.options) {
                            try {
                                const rawOptions = typeof item.options === "string" ? JSON.parse(item.options) : item.options;
                                structuredOptions = rawOptions.map((opt: any) => ({
                                    id: opt.id || generateId(),
                                    groupName: opt.groupName || opt.title || "Options",
                                    type: opt.type === 'CHECKBOX' ? 'CHECKBOX' : 'RADIO',
                                    items: (opt.values || opt.items || []).map((val: any) => ({
                                        name: val.name || "",
                                        price: val.price || 0
                                    }))
                                }));
                            } catch (e) {
                                structuredOptions = [];
                            }
                        }

                        return (
                            <View key={computedItemKey} style={[styles.itemRow, item.isAvailable === false ? styles.deactivatedItemRow : null]}>
                                <Image source={{ uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${item.image}` }} style={styles.thumb} />
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
                                        <Text style={styles.itemTitle}>{item.name}</Text>
                                        {item.isAvailable === false && (
                                            <View style={styles.soldOutBadge}>
                                                <AlertTriangle size={10} color="#e74c3c" />
                                                <Text style={styles.soldOutText}>OOS</Text>
                                            </View>
                                        )}
                                    </View>

                                    {/* Render item tags inside rows */}
                                    {item.tags && item.tags.length > 0 && (
                                        <Text style={{ fontSize: 10, color: "#e67e22", fontWeight: "600" }}>
                                            [{item.tags.join(" • ").toUpperCase()}]
                                        </Text>
                                    )}

                                    <Text style={styles.itemDesc} numberOfLines={1}>{item.description}</Text>
                                    {structuredOptions.length > 0 && (
                                        <Text style={styles.listOptionSummaryInlineText} numberOfLines={1}>
                                            Options: {structuredOptions.map(o => o.groupName).join(", ")}
                                        </Text>
                                    )}
                                    <View style={styles.priceRow}>
                                        <Text style={styles.itemPrice}>{item.price} DH</Text>
                                        {item.showDiscount && item.oldPrice && (
                                            <Text style={styles.itemOldPrice}>{item.oldPrice} DH</Text>
                                        )}
                                    </View>
                                </View>
                                <View style={styles.actionColumn}>
                                    <TouchableOpacity
                                        style={[styles.statusMiniActionBtn, item.isAvailable !== false ? styles.activeStatusBg : styles.deactiveStatusBg]}
                                        onPress={() => handleToggleActiveStatus(item)}
                                    >
                                        {item.isAvailable !== false ? (
                                            <CheckCircle2 size={16} color="#2ecc71" />
                                        ) : (
                                            <XCircle size={16} color="#e74c3c" />
                                        )}
                                    </TouchableOpacity>
                                    <View style={{ flexDirection: "row", marginTop: 6 }}>
                                        <TouchableOpacity style={styles.editBtn} onPress={() => startEditingProduct(item)}>
                                            <Edit2 size={14} color="#3182ce" />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.deleteBtn, { marginLeft: 6 }]}
                                            onPress={() => productIdentifier && handleDeleteProduct(productIdentifier)}
                                        >
                                            <Trash2 size={14} color="#e74c3c" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        );
                    })}
                </View>
            )}

            {/* Custom Category Creation Modal */}
            <Modal visible={showCategoryModal} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Add Custom Tag Descriptor</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="e.g., deal, vegan, chef-special"
                            value={newCategoryName}
                            onChangeText={setNewCategoryName}
                            autoCapitalize="none"
                            placeholderTextColor="#a0aec0"
                        />
                        <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
                            <TouchableOpacity style={{ marginRight: 12, padding: 8 }} onPress={() => setShowCategoryModal(false)}>
                                <Text style={{ color: "#718096" }}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={{ backgroundColor: "#3182ce", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 }} onPress={handleAddCategory}>
                                <Text style={{ color: "#fff", fontWeight: "600" }}>Save Tag</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f7fafc" },
    card: { backgroundColor: "#fff", margin: 16, padding: 16, borderRadius: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
    editingCardBorder: { borderColor: "#3182ce", borderWidth: 1.5 },
    headerTitle: { fontSize: 16, fontWeight: "700", color: "#2d3748", marginBottom: 16 },
    categoryContainer: { marginBottom: 14 },
    subLabel: { fontSize: 12, color: "#718096", fontWeight: "600" },
    horizontalPillsContainer: { paddingVertical: 4, gap: 8 },
    tagPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: "#edf2f7", borderOpacity: 0.5, marginRight: 6 },
    tagPillActive: { backgroundColor: "#e67e22" },
    tagPillText: { fontSize: 11, color: "#4a5568", fontWeight: "700" },
    tagPillTextActive: { color: "#fff" },
    input: { height: 44, borderColor: "#e2e8f0", borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, marginBottom: 12, color: "#2d3748", backgroundColor: "#fff", fontSize: 14 },
    indentInput: { marginLeft: 12, borderColor: "#cbd5e0" },
    imagePickerButton: { height: 120, borderRadius: 8, borderStyle: "dashed", borderWidth: 1.5, borderColor: "#cbd5e0", justifyContent: "center", alignItems: "center", marginBottom: 14, overflow: "hidden", backgroundColor: "#f8fafc" },
    formImagePreview: { width: "100%", height: "100%" },
    pickerPlaceholderContainer: { alignItems: "center" },
    imagePickerText: { fontSize: 12, color: "#718096", marginTop: 4 },
    toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
    toggleLabelBlock: { flexDirection: "row", alignItems: "center", gap: 6 },
    toggleLabelText: { fontSize: 13, fontWeight: "600", color: "#4a5568" },
    timeScheduleBlock: { flexDirection: "row", paddingLeft: 12, marginTop: 4 },
    optionsSectionDivider: { borderTopWidth: 1, borderTopColor: "#edf2f7", marginTop: 12, paddingTop: 12 },
    optionGroupWrapperCard: { backgroundColor: "#f8fafc", padding: 12, borderRadius: 8, marginVertical: 6, borderWidth: 1, borderColor: "#e2e8f0" },
    optionGroupHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
    optionGroupHeaderText: { fontSize: 12, fontWeight: "700", color: "#2d3748" },
    optionItemRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 3, paddingLeft: 6 },
    optionItemBadgeRow: { fontSize: 12, color: "#4a5568" },
    subItemFormRow: { flexDirection: "row", marginTop: 8, alignItems: "center" },
    miniPlusBtn: { backgroundColor: "#3182ce", height: 38, width: 38, borderRadius: 8, justifyContent: "center", alignItems: "center" },
    addNewGroupCardContainer: { marginTop: 10, padding: 10, backgroundColor: "#edf2f7", borderRadius: 8 },
    groupAddActionBtn: { backgroundColor: "#3182ce", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
    addButton: { backgroundColor: "#e67e22", height: 46, borderRadius: 8, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 14 },
    saveEditBtn: { backgroundColor: "#3182ce" },
    addBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
    cancelEditBtn: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, marginTop: 12 },
    cancelEditText: { color: "#718096", fontSize: 13, fontWeight: "600" },
    itemRow: { flexDirection: "row", backgroundColor: "#fff", padding: 12, borderRadius: 10, marginBottom: 10, alignItems: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 4, elevation: 1 },
    deactivatedItemRow: { opacity: 0.6 },
    thumb: { width: 64, height: 64, borderRadius: 8, backgroundColor: "#edf2f7" },
    itemTitle: { fontSize: 14, fontWeight: "700", color: "#2d3748" },
    soldOutBadge: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: "#fde8e8", paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4, marginLeft: 6 },
    soldOutText: { color: "#e74c3c", fontSize: 9, fontWeight: "800" },
    itemDesc: { fontSize: 12, color: "#718096", marginVertical: 2 },
    listOptionSummaryInlineText: { fontSize: 11, color: "#4a5568", fontStyle: "italic" },
    priceRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    itemPrice: { fontSize: 13, fontWeight: "700", color: "#2c3e50" },
    itemOldPrice: { fontSize: 11, color: "#a0aec0", textDecorationLine: "line-through" },
    actionColumn: { alignItems: "flex-end", justifyContent: "center", minWidth: 60 },
    statusMiniActionBtn: { padding: 4, borderRadius: 6 },
    activeStatusBg: { backgroundColor: "#e8f8f5" },
    deactiveStatusBg: { backgroundColor: "#fde8e8" },
    editBtn: { padding: 6, backgroundColor: "#ebf8ff", borderRadius: 6 },
    deleteBtn: { padding: 6, backgroundColor: "#fff5f5", borderRadius: 6 },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 },
    modalContent: { backgroundColor: "#fff", padding: 20, borderRadius: 12 },
    modalTitle: { fontSize: 15, fontWeight: "700", marginBottom: 12, color: "#2d3748" }
});