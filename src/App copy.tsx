import React, { useState, useEffect, useCallback } from 'react';
import { Plus, ChevronUp, ChevronDown, Globe, Trash2, Hash, X, DollarSign, Euro, PoundSterling, Pen as Yen, GripVertical, ArrowLeftRight, ArrowUpDown, Bookmark, Share2, Heart, Send } from 'lucide-react';

interface Product {
  id: number;
  price: string;
  weight: string;
  pricePerKg: number;
  pricePerKgInput: string; // Новое поле для ввода цены за кг
  originalIndex: number;
  isCalculating?: boolean;
  sortOrder?: number;
  lastCalculatedPrice?: string;
  lastCalculatedWeight?: string;
  lastCalculatedPricePerKg?: string;
  calculationMode?: 'forward' | 'reverse' | 'weight'; // Добавлен режим расчета веса
}

interface Currency {
  code: string;
  name: string;
  symbol: string;
  flag: string;
  icon?: React.ComponentType<any>;
}

interface ExchangeRates {
  [key: string]: number;
}

interface ColumnOrder {
  id: string;
  label: string;
  icon: React.ReactNode;
  width: string;
}

type SortField = 'price' | 'weight' | 'pricePerKg';
type SortDirection = 'asc' | 'desc';

const currencies: Currency[] = [
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽', flag: '🇷🇺', icon: () => <span className="text-lg font-bold">₽</span> },
  { code: 'USD', name: 'US Dollar', symbol: '$', flag: '🇺🇸', icon: DollarSign },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺', icon: Euro },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', flag: '🇹🇷', icon: () => <span className="text-lg font-bold">₺</span> },
  { code: 'GBP', name: 'British Pound', symbol: '£', flag: '🇬🇧', icon: PoundSterling },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', flag: '🇯🇵', icon: Yen },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', flag: '🇨🇳', icon: Yen },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', flag: '🇰🇷', icon: () => <span className="text-lg font-bold">₩</span> },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', flag: '🇮🇳', icon: () => <span className="text-lg font-bold">₹</span> },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', flag: '🇹🇭', icon: () => <span className="text-lg font-bold">฿</span> },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', flag: '🇦🇪', icon: () => <span className="text-sm font-bold">د.إ</span> },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', flag: '🇨🇦', icon: DollarSign },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', flag: '🇦🇺', icon: DollarSign },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', flag: '🇨🇭', icon: () => <span className="text-xs font-bold">CHF</span> },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', flag: '🇸🇪', icon: () => <span className="text-sm font-bold">kr</span> }
];

function App() {
  const [products, setProducts] = useState<Product[]>([
    { id: 1, price: '', weight: '', pricePerKg: 0, pricePerKgInput: '', originalIndex: 0, sortOrder: 0, lastCalculatedPrice: '', lastCalculatedWeight: '', lastCalculatedPricePerKg: '', calculationMode: 'forward' },
    { id: 2, price: '', weight: '', pricePerKg: 0, pricePerKgInput: '', originalIndex: 1, sortOrder: 1, lastCalculatedPrice: '', lastCalculatedWeight: '', lastCalculatedPricePerKg: '', calculationMode: 'forward' },
    { id: 3, price: '', weight: '', pricePerKg: 0, pricePerKgInput: '', originalIndex: 2, sortOrder: 2, lastCalculatedPrice: '', lastCalculatedWeight: '', lastCalculatedPricePerKg: '', calculationMode: 'forward' },
    { id: 4, price: '', weight: '', pricePerKg: 0, pricePerKgInput: '', originalIndex: 3, sortOrder: 3, lastCalculatedPrice: '', lastCalculatedWeight: '', lastCalculatedPricePerKg: '', calculationMode: 'forward' },
    { id: 5, price: '', weight: '', pricePerKg: 0, pricePerKgInput: '', originalIndex: 4, sortOrder: 4, lastCalculatedPrice: '', lastCalculatedWeight: '', lastCalculatedPricePerKg: '', calculationMode: 'forward' }
  ]);

  const [nextId, setNextId] = useState(6);
  const [bestValueId, setBestValueId] = useState<number | null>(null);
  const [worstValueId, setWorstValueId] = useState<number | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(currencies[0]); // RUB as default
  const [targetCurrency, setTargetCurrency] = useState<Currency>(currencies[1]); // USD as default target
  const [exchangeRates, setExchangeRates] = useState<ExchangeRates>({});
  const [isLoadingRates, setIsLoadingRates] = useState(false);
  const [calculationTimeouts, setCalculationTimeouts] = useState<Map<number, NodeJS.Timeout>>(new Map());
  
  // Новое состояние для активации конвертации
  const [isConversionActive, setIsConversionActive] = useState(false);

  // Состояние для сортировки
  const [sortField, setSortField] = useState<SortField>('pricePerKg');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Состояние для порядка столбцов - с динамическими названиями
  const [columnOrder, setColumnOrder] = useState<ColumnOrder[]>([]);

  // Функция для получения динамических названий столбцов
  const getDynamicColumnOrder = (): ColumnOrder[] => {
    const currentCurrency = isConversionActive ? selectedCurrency : currencies[0]; // RUB по умолчанию
    
    return [
      { 
        id: 'price', 
        label: `Цена в ${currentCurrency.code}`, 
        icon: <span className="text-sm">💰</span>, 
        width: 'flex-1' 
      },
      { 
        id: 'weight', 
        label: 'Вес в граммах', 
        icon: <span className="text-sm">🍅</span>, 
        width: 'flex-1' 
      },
      { 
        id: 'pricePerKg', 
        label: 'За 1 килограмм', 
        icon: <span className="text-sm">⚖️</span>, 
        width: 'flex-1' 
      }
    ];
  };

  // Обновляем названия столбцов при изменении валюты или активации конвертации
  useEffect(() => {
    setColumnOrder(getDynamicColumnOrder());
  }, [selectedCurrency.code, isConversionActive]);

  // Инициализация столбцов при загрузке
  useEffect(() => {
    setColumnOrder(getDynamicColumnOrder());
  }, []);

  // Состояние для перетаскивания (улучшенное для мобильных)
  const [draggedColumn, setDraggedColumn] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [touchStartTime, setTouchStartTime] = useState<number>(0);
  const [longPressTriggered, setLongPressTriggered] = useState<boolean>(false);
  const [touchStartPos, setTouchStartPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Validate and format numeric input with decimal support
  const validateNumericInput = (value: string): string => {
    // Replace comma with dot for decimal separator
    let cleaned = value.replace(/,/g, '.');
    // Remove all non-digit characters except dots and spaces
    cleaned = cleaned.replace(/[^\d\.\s]/g, '');
    // Ensure only one decimal point
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    // Remove extra spaces and format
    const formatted = cleaned.replace(/\s+/g, ' ').trim();
    return formatted;
  };

  // Format number with spaces as thousands separator and comma as decimal separator
  const formatNumberWithSpaces = (value: string): string => {
    const cleaned = validateNumericInput(value);
    if (!cleaned) return cleaned;
    
    const parts = cleaned.split('.');
    const integerPart = parts[0].replace(/\s/g, '');
    const decimalPart = parts[1] || '';
    
    if (!integerPart || isNaN(Number(integerPart))) return cleaned;
    
    const formattedInteger = Number(integerPart).toLocaleString('ru-RU').replace(/,/g, ' ');
    
    if (decimalPart !== undefined && parts.length > 1) {
      return formattedInteger + ',' + decimalPart;
    }
    
    return formattedInteger;
  };

  // Parse number from formatted string
  const parseFormattedNumber = (value: string): number => {
    // Replace comma with dot and remove spaces
    const normalized = value.replace(/,/g, '.').replace(/\s/g, '');
    return parseFloat(normalized) || 0;
  };

  // Format price with comma as decimal separator and space as thousands separator (up to 2 decimal places)
  const formatPriceWithComma = (value: number): string => {
    if (value === 0) return '—';
    return value.toLocaleString('ru-RU', { 
      minimumFractionDigits: 0, 
      maximumFractionDigits: 2 
    });
  };

  // УЛУЧШЕННАЯ функция градиентной окраски с точным расчетом позиции
  const getGradientColor = (product: Product, validProducts: Product[]) => {
    if (validProducts.length <= 1 || product.pricePerKg === 0) {
      return {
        border: 'border-gray-200',
        background: 'bg-white',
        text: 'text-gray-800',
        ring: '',
        scale: 'scale-100',
        zIndex: 1,
        numberBg: 'bg-gray-400',
        numberText: 'text-white'
      };
    }

    const sortedProducts = validProducts.sort((a, b) => a.pricePerKg - b.pricePerKg);
    const position = sortedProducts.findIndex(p => p.id === product.id);
    const totalPositions = sortedProducts.length;

    if (position === 0) {
      // Лучшая позиция - мягкий зеленый
      return {
        border: 'border-green-300',
        background: 'bg-gradient-to-r from-green-50 to-green-100',
        text: 'text-green-900',
        ring: 'ring-1 ring-green-200',
        scale: 'scale-100',
        zIndex: 5,
        numberBg: 'bg-green-500',
        numberText: 'text-white'
      };
    } else if (position === totalPositions - 1 && totalPositions > 1) {
      // Худшая позиция - мягкий красный
      return {
        border: 'border-red-300',
        background: 'bg-gradient-to-r from-red-50 to-red-100',
        text: 'text-red-900',
        ring: 'ring-1 ring-red-200',
        scale: 'scale-100',
        zIndex: 4,
        numberBg: 'bg-red-500',
        numberText: 'text-white'
      };
    } else {
      // ДИНАМИЧЕСКИЙ ГРАДИЕНТ: точный расчет позиции в процентах
      const ratio = position / (totalPositions - 1);
      
      // Создаем плавный переход от зеленого к красному с множественными оттенками
      const hue = Math.round(120 * (1 - ratio)); // От 120 (зеленый) до 0 (красный)
      const saturation = Math.round(40 + 20 * ratio); // Уменьшенная насыщенность
      const lightness = Math.round(90 - 10 * ratio); // Более светлые тона
      
      // Определяем цвета границы и номера на основе оттенка
      let borderColor, numberBg;
      if (hue > 80) {
        borderColor = 'border-lime-300';
        numberBg = 'bg-lime-500';
      } else if (hue > 60) {
        borderColor = 'border-yellow-300';
        numberBg = 'bg-yellow-500';
      } else if (hue > 30) {
        borderColor = 'border-orange-300';
        numberBg = 'bg-orange-500';
      } else {
        borderColor = 'border-red-300';
        numberBg = 'bg-red-500';
      }
      
      return {
        border: borderColor,
        background: `bg-gradient-to-r`,
        text: 'text-gray-800',
        ring: `ring-1 ring-opacity-30`,
        scale: `scale-100`,
        zIndex: 3,
        numberBg: numberBg,
        numberText: 'text-white',
        customStyle: {
          background: `linear-gradient(to right, hsl(${hue}, ${saturation}%, ${lightness}%), hsl(${hue}, ${saturation + 5}%, ${lightness - 3}%))`,
          boxShadow: `0 0 ${Math.round(5 * (1 - ratio))}px hsla(${hue}, ${saturation}%, 50%, 0.2)`
        }
      };
    }
  };

  // Fetch real cash exchange rates - ТОЛЬКО при активации конвертации
  useEffect(() => {
    if (!isConversionActive) return; // Не загружаем курсы, если конвертация неактивна

    const fetchRealExchangeRates = async () => {
      setIsLoadingRates(true);
      try {
        // Using multiple sources for more accurate cash rates
        const responses = await Promise.allSettled([
          fetch(`https://api.fxratesapi.com/latest?base=${selectedCurrency.code}&currencies=${targetCurrency.code}`),
          fetch(`https://api.exchangerate.host/latest?base=${selectedCurrency.code}&symbols=${targetCurrency.code}`),
          fetch(`https://open.er-api.com/v6/latest/${selectedCurrency.code}`)
        ]);

        let rate = null;
        
        // Try to get rate from first successful response
        for (const response of responses) {
          if (response.status === 'fulfilled' && response.value.ok) {
            const data = await response.value.json();
            if (data.rates && data.rates[targetCurrency.code]) {
              rate = data.rates[targetCurrency.code];
              // Add cash exchange spread (typically 2-5% worse than interbank rate)
              const cashSpread = 1.03; // 3% spread for cash exchange
              rate = selectedCurrency.code === 'RUB' ? rate / cashSpread : rate * cashSpread;
              break;
            }
          }
        }

        if (rate) {
          setExchangeRates({ [targetCurrency.code]: rate });
        } else {
          // Fallback to realistic cash exchange rates
          const fallbackRates: ExchangeRates = {
            'USD': selectedCurrency.code === 'RUB' ? 0.0105 : 95.5,
            'EUR': selectedCurrency.code === 'RUB' ? 0.0095 : 105.2,
            'RUB': selectedCurrency.code === 'USD' ? 95.5 : selectedCurrency.code === 'EUR' ? 105.2 : 1,
            'TRY': selectedCurrency.code === 'RUB' ? 0.35 : selectedCurrency.code === 'USD' ? 28.5 : 30.1,
            'GBP': selectedCurrency.code === 'RUB' ? 0.008 : 125.0,
            'JPY': selectedCurrency.code === 'USD' ? 152 : 0.0066,
            'CNY': selectedCurrency.code === 'USD' ? 7.3 : 0.137,
            'KRW': selectedCurrency.code === 'USD' ? 1320 : 0.00076,
            'INR': selectedCurrency.code === 'USD' ? 83.5 : 0.012,
            'THB': selectedCurrency.code === 'USD' ? 36.2 : 0.0276,
            'AED': selectedCurrency.code === 'USD' ? 3.68 : 0.272,
            'CAD': selectedCurrency.code === 'USD' ? 1.37 : 0.73,
            'AUD': selectedCurrency.code === 'USD' ? 1.52 : 0.658,
            'CHF': selectedCurrency.code === 'USD' ? 0.91 : 1.099,
            'SEK': selectedCurrency.code === 'USD' ? 10.8 : 0.0926
          };
          
          if (fallbackRates[targetCurrency.code]) {
            setExchangeRates({ [targetCurrency.code]: fallbackRates[targetCurrency.code] });
          }
        }
      } catch (error) {
        console.error('Error fetching exchange rates:', error);
      } finally {
        setIsLoadingRates(false);
      }
    };

    if (selectedCurrency.code !== targetCurrency.code) {
      fetchRealExchangeRates();
    }
  }, [selectedCurrency.code, targetCurrency.code, isConversionActive]); // Добавлен isConversionActive

  // Функция сортировки
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Функция получения отсортированных продуктов
  const getSortedProducts = () => {
    const sorted = [...products].sort((a, b) => {
      let aValue: number;
      let bValue: number;

      switch (sortField) {
        case 'price':
          aValue = parseFormattedNumber(a.price);
          bValue = parseFormattedNumber(b.price);
          break;
        case 'weight':
          aValue = parseFormattedNumber(a.weight);
          bValue = parseFormattedNumber(b.weight);
          break;
        case 'pricePerKg':
          aValue = a.pricePerKg;
          bValue = b.pricePerKg;
          break;
        default:
          return 0;
      }

      // Пустые значения всегда в конце
      if (aValue === 0 && bValue === 0) return 0;
      if (aValue === 0) return 1;
      if (bValue === 0) return -1;

      if (sortDirection === 'asc') {
        return aValue - bValue;
      } else {
        return bValue - aValue;
      }
    });

    return sorted;
  };

  // Optimized calculation - only for changed products
  const performCalculation = useCallback((changedProductIds?: number[]) => {
    setProducts(prev => {
      const updatedProducts = prev.map(product => {
        // Only recalculate if product changed or no specific IDs provided
        const shouldRecalculate = !changedProductIds || changedProductIds.includes(product.id);
        
        if (shouldRecalculate) {
          const price = parseFormattedNumber(product.price);
          const weight = parseFormattedNumber(product.weight);
          const pricePerKgInputValue = parseFormattedNumber(product.pricePerKgInput);
          
          let finalPricePerKg = 0;
          let updatedPrice = product.price;
          let updatedWeight = product.weight;
          let calculationMode = product.calculationMode || 'forward';
          
          // Определяем, что изменилось для выбора режима расчета
          const priceChanged = product.price !== product.lastCalculatedPrice;
          const weightChanged = product.weight !== product.lastCalculatedWeight;
          const pricePerKgChanged = product.pricePerKgInput !== product.lastCalculatedPricePerKg;
          
          // ИСПРАВЛЕННАЯ ЛОГИКА: Приоритет расчетов
          if (pricePerKgInputValue > 0 && price > 0 && priceChanged && !weightChanged && !pricePerKgChanged) {
            // РАСЧЕТ ВЕСА: цена + цена за кг -> вес
            calculationMode = 'weight';
            finalPricePerKg = pricePerKgInputValue;
            const calculatedWeight = (price * 1000) / pricePerKgInputValue;
            updatedWeight = formatNumberWithSpaces(calculatedWeight.toFixed(0));
          } else if (pricePerKgInputValue > 0 && weight > 0 && (pricePerKgChanged || (weightChanged && !priceChanged))) {
            // ОБРАТНЫЙ РАСЧЕТ: цена за кг + вес -> общая цена
            calculationMode = 'reverse';
            finalPricePerKg = pricePerKgInputValue;
            const calculatedPrice = (pricePerKgInputValue * weight) / 1000;
            updatedPrice = formatNumberWithSpaces(calculatedPrice.toFixed(2));
          } else if (price > 0 && weight > 0 && (priceChanged || weightChanged) && !pricePerKgChanged) {
            // ПРЯМОЙ РАСЧЕТ: цена + вес -> цена за кг
            calculationMode = 'forward';
            finalPricePerKg = (price / weight) * 1000;
          } else if (pricePerKgInputValue > 0) {
            // Если есть только цена за кг, используем её
            finalPricePerKg = pricePerKgInputValue;
          } else if (price > 0 && weight > 0) {
            // Если есть цена и вес, рассчитываем цену за кг
            finalPricePerKg = (price / weight) * 1000;
          }
          
          return { 
            ...product, 
            price: updatedPrice,
            weight: updatedWeight,
            pricePerKg: finalPricePerKg, 
            isCalculating: false,
            calculationMode,
            lastCalculatedPrice: updatedPrice,
            lastCalculatedWeight: updatedWeight,
            lastCalculatedPricePerKg: product.pricePerKgInput
          };
        }
        
        return { ...product, isCalculating: false };
      });

      // Find best and worst values
      const validProducts = updatedProducts.filter(p => p.pricePerKg > 0);
      if (validProducts.length > 1) {
        const bestProduct = validProducts.reduce((min, current) => 
          current.pricePerKg < min.pricePerKg ? current : min
        );
        const worstProduct = validProducts.reduce((max, current) => 
          current.pricePerKg > max.pricePerKg ? current : max
        );
        setBestValueId(bestProduct.id);
        setWorstValueId(worstProduct.id !== bestProduct.id ? worstProduct.id : null);
      } else if (validProducts.length === 1) {
        setBestValueId(validProducts[0].id);
        setWorstValueId(null);
      } else {
        setBestValueId(null);
        setWorstValueId(null);
      }

      return updatedProducts;
    });
  }, []);

  // Optimized calculation trigger - only for changed products
  useEffect(() => {
    // Find products that have changed
    const changedProductIds = products
      .filter(p => p.price !== p.lastCalculatedPrice || p.weight !== p.lastCalculatedWeight || p.pricePerKgInput !== p.lastCalculatedPricePerKg)
      .map(p => p.id);

    if (changedProductIds.length === 0) return;

    // Clear existing timeouts for changed products
    changedProductIds.forEach(id => {
      const existingTimeout = calculationTimeouts.get(id);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }
    });

    // Mark only changed products as calculating
    setProducts(prev => prev.map(p => 
      changedProductIds.includes(p.id) ? { ...p, isCalculating: true } : p
    ));

    // Set new timeouts for changed products
    const newTimeouts = new Map(calculationTimeouts);
    
    changedProductIds.forEach(id => {
      const timeout = setTimeout(() => {
        performCalculation([id]);
        newTimeouts.delete(id);
        setCalculationTimeouts(new Map(newTimeouts));
      }, 600);
      
      newTimeouts.set(id, timeout);
    });

    setCalculationTimeouts(newTimeouts);

    return () => {
      changedProductIds.forEach(id => {
        const timeout = newTimeouts.get(id);
        if (timeout) {
          clearTimeout(timeout);
        }
      });
    };
  }, [products.map(p => `${p.id}-${p.price}-${p.weight}-${p.pricePerKgInput}`).join('|')]);

  const updateProduct = (id: number, field: keyof Product, value: string) => {
    setProducts(prev => prev.map(product => 
      product.id === id ? { ...product, [field]: value } : product
    ));
  };

  const adjustWeight = (id: number, delta: number) => {
    setProducts(prev => prev.map(product => {
      if (product.id === id) {
        const currentWeight = parseFormattedNumber(product.weight);
        const newWeight = Math.max(0, currentWeight + delta);
        return { ...product, weight: formatNumberWithSpaces(newWeight.toString()) };
      }
      return product;
    }));
  };

  const adjustPrice = (id: number, delta: number) => {
    setProducts(prev => prev.map(product => {
      if (product.id === id) {
        const currentPrice = parseFormattedNumber(product.price);
        const newPrice = Math.max(0, currentPrice + delta);
        return { ...product, price: formatNumberWithSpaces(newPrice.toString()) };
      }
      return product;
    }));
  };

  const adjustPricePerKg = (id: number, delta: number) => {
    setProducts(prev => prev.map(product => {
      if (product.id === id) {
        const currentPricePerKg = parseFormattedNumber(product.pricePerKgInput);
        const newPricePerKg = Math.max(0, currentPricePerKg + delta);
        return { ...product, pricePerKgInput: formatNumberWithSpaces(newPricePerKg.toString()) };
      }
      return product;
    }));
  };

  const addProduct = () => {
    const newProduct: Product = {
      id: nextId,
      price: '',
      weight: '',
      pricePerKg: 0,
      pricePerKgInput: '',
      originalIndex: products.length,
      sortOrder: products.length,
      lastCalculatedPrice: '',
      lastCalculatedWeight: '',
      lastCalculatedPricePerKg: '',
      calculationMode: 'forward'
    };
    setProducts(prev => [...prev, newProduct]);
    setNextId(prev => prev + 1);
  };

  const removeProduct = (id: number) => {
    if (products.length > 1) {
      // Clear timeout for removed product
      const timeout = calculationTimeouts.get(id);
      if (timeout) {
        clearTimeout(timeout);
        const newTimeouts = new Map(calculationTimeouts);
        newTimeouts.delete(id);
        setCalculationTimeouts(newTimeouts);
      }
      
      setProducts(prev => prev.filter(product => product.id !== id));
    }
  };

  const convertPrice = (price: number) => {
    if (!exchangeRates[targetCurrency.code] || price === 0) return 0;
    return price * exchangeRates[targetCurrency.code];
  };

  const formatConvertedPrice = (price: number) => {
    if (price === 0) return '—';
    const converted = convertPrice(price);
    return converted.toLocaleString('ru-RU', { 
      minimumFractionDigits: 0, 
      maximumFractionDigits: 2 
    });
  };

  const handlePriceChange = (id: number, value: string) => {
    const validated = validateNumericInput(value);
    const formatted = formatNumberWithSpaces(validated);
    updateProduct(id, 'price', formatted);
  };

  const handleWeightChange = (id: number, value: string) => {
    const validated = validateNumericInput(value);
    const formatted = formatNumberWithSpaces(validated);
    updateProduct(id, 'weight', formatted);
  };

  const handlePricePerKgChange = (id: number, value: string) => {
    const validated = validateNumericInput(value);
    const formatted = formatNumberWithSpaces(validated);
    updateProduct(id, 'pricePerKgInput', formatted);
  };

  // Handle key press to allow decimal input
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Allow: backspace, delete, tab, escape, enter, space (for thousands separator), comma and dot for decimals
    if ([8, 9, 27, 13, 32, 46, 188, 190].indexOf(e.keyCode) !== -1 ||
        // Allow Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X
        (e.keyCode === 65 && e.ctrlKey === true) ||
        (e.keyCode === 67 && e.ctrlKey === true) ||
        (e.keyCode === 86 && e.ctrlKey === true) ||
        (e.keyCode === 88 && e.ctrlKey === true)) {
      return;
    }
    // Ensure that it is a number and stop the keypress
    if ((e.shiftKey || (e.keyCode < 48 || e.keyCode > 57)) && (e.keyCode < 96 || e.keyCode > 105)) {
      e.preventDefault();
    }
  };

  const getProductRank = (product: Product) => {
    const validProducts = products.filter(p => p.pricePerKg > 0);
    if (validProducts.length === 0 || product.pricePerKg === 0) return null;
    
    const sortedProducts = validProducts.sort((a, b) => a.pricePerKg - b.pricePerKg);
    return sortedProducts.findIndex(p => p.id === product.id) + 1;
  };

  const getCurrencyIcon = (currency: Currency) => {
    if (currency.icon) {
      const IconComponent = currency.icon;
      return <IconComponent className="w-4 h-4 text-blue-600" />;
    }
    return <span className="text-lg">🪙</span>;
  };

  // Функция переключения валют местами
  const swapCurrencies = () => {
    const temp = selectedCurrency;
    setSelectedCurrency(targetCurrency);
    setTargetCurrency(temp);
  };

  // Функция активации/деактивации конвертации
  const toggleConversion = () => {
    setIsConversionActive(!isConversionActive);
    if (!isConversionActive) {
      // При активации сбрасываем курсы для перезагрузки
      setExchangeRates({});
    }
  };

  // Исправленная функция для добавления в закладки
  const addToBookmarks = () => {
    const userAgent = navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(userAgent);
    const isAndroid = /android/.test(userAgent);
    const isMobile = isIOS || isAndroid;

    if (isMobile) {
      if (isIOS) {
        alert('Для добавления на главный экран:\n\n1. Нажмите кнопку "Поделиться" (квадрат со стрелкой)\n2. Выберите "На экран Домой"\n3. Нажмите "Добавить"');
      } else if (isAndroid) {
        alert('Для добавления на главный экран:\n\n1. Откройте меню браузера (три точки)\n2. Выберите "Добавить на главный экран"\n3. Нажмите "Добавить"');
      }
    } else {
      // Desktop
      try {
        // Попробуем добавить в закладки через браузерный API
        if (window.external && 'AddFavorite' in window.external) {
          // Internet Explorer
          (window.external as any).AddFavorite(window.location.href, document.title);
        } else {
          // Другие браузеры
          alert('Для добавления в закладки:\n\nНажмите Ctrl+D (Windows) или Cmd+D (Mac)\nили используйте меню браузера "Закладки" → "Добавить закладку"');
        }
      } catch (error) {
        alert('Для добавления в закладки:\n\nНажмите Ctrl+D (Windows) или Cmd+D (Mac)\nили используйте меню браузера "Закладки" → "Добавить закладку"');
      }
    }
  };

  const shareApp = async (e: React.MouseEvent) => {
    // Prevent any event bubbling
    e.preventDefault();
    e.stopPropagation();

    const shareData = {
      title: 'Pomidollar.ru - Калькулятор стоимости товара',
      text: 'Удобный калькулятор для сравнения цен за килограмм с конвертацией валют',
      url: window.location.href
    };

    try {
      // Check if Web Share API is supported and available
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
        return;
      }
    } catch (error) {
      console.error('Web Share API failed:', error);
      // Fall through to clipboard fallback
    }

    // Fallback to clipboard
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        alert('Ссылка скопирована в буфер обмена!');
        return;
      }
    } catch (error) {
      console.error('Clipboard API failed:', error);
      // Fall through to manual copy fallback
    }

    // Final fallback - manual text selection
    try {
      const textArea = document.createElement('textarea');
      textArea.value = window.location.href;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      
      if (successful) {
        alert('Ссылка скопирована в буфер обмена!');
      } else {
        alert('Не удалось скопировать ссылку. Попробуйте скопировать URL вручную: ' + window.location.href);
      }
    } catch (error) {
      console.error('Manual copy failed:', error);
      alert('Не удалось скопировать ссылку. URL: ' + window.location.href);
    }
  };

  // УЛУЧШЕННЫЕ функции для перетаскивания столбцов с поддержкой touch-событий
  const handleColumnTouchStart = (e: React.TouchEvent, columnId: string) => {
    const touch = e.touches[0];
    setTouchStartTime(Date.now());
    setTouchStartPos({ x: touch.clientX, y: touch.clientY });
    setLongPressTriggered(false);
    setDragOffset({ x: 0, y: 0 });
    
    // Запускаем таймер для долгого нажатия (500ms)
    const longPressTimer = setTimeout(() => {
      if (!longPressTriggered) {
        setLongPressTriggered(true);
        setDraggedColumn(columnId);
        setIsDragging(true);
        
        // Вибрация для обратной связи (если поддерживается)
        if (navigator.vibrate) {
          navigator.vibrate(50);
        }
      }
    }, 500);

    // Сохраняем таймер для возможной отмены
    (e.target as any).longPressTimer = longPressTimer;
  };

  const handleColumnTouchMove = (e: React.TouchEvent, columnId: string) => {
    if (!isDragging || !longPressTriggered || !touchStartPos) return;
    
    e.preventDefault(); // Предотвращаем скролл страницы
    
    const touch = e.touches[0];
    const deltaX = touch.clientX - touchStartPos.x;
    const deltaY = touch.clientY - touchStartPos.y;
    
    setDragOffset({ x: deltaX, y: deltaY });
    
    // Определяем, над каким столбцом находится палец
    const elementFromPoint = document.elementFromPoint(touch.clientX, touch.clientY);
    const columnElement = elementFromPoint?.closest('[data-column-id]');
    
    if (columnElement) {
      const targetColumnId = columnElement.getAttribute('data-column-id');
      if (targetColumnId && targetColumnId !== draggedColumn) {
        setDragOverColumn(targetColumnId);
      }
    } else {
      setDragOverColumn(null);
    }
  };

  const handleColumnTouchEnd = (e: React.TouchEvent, columnId: string) => {
    // Отменяем таймер долгого нажатия
    const target = e.target as any;
    if (target.longPressTimer) {
      clearTimeout(target.longPressTimer);
    }

    if (isDragging && draggedColumn && dragOverColumn && draggedColumn !== dragOverColumn) {
      // Выполняем перестановку столбцов
      const draggedIndex = columnOrder.findIndex(col => col.id === draggedColumn);
      const targetIndex = columnOrder.findIndex(col => col.id === dragOverColumn);

      if (draggedIndex !== -1 && targetIndex !== -1) {
        const newColumnOrder = [...columnOrder];
        const [draggedItem] = newColumnOrder.splice(draggedIndex, 1);
        newColumnOrder.splice(targetIndex, 0, draggedItem);
        setColumnOrder(newColumnOrder);
      }
    }

    // Сброс всех состояний перетаскивания
    setDraggedColumn(null);
    setDragOverColumn(null);
    setIsDragging(false);
    setLongPressTriggered(false);
    setTouchStartPos(null);
    setDragOffset({ x: 0, y: 0 });
  };

  // Обработчики для desktop drag & drop (сохраняем совместимость)
  const handleColumnDragStart = (e: React.DragEvent, columnId: string) => {
    setDraggedColumn(columnId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', columnId);
  };

  const handleColumnDragOver = (e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(columnId);
  };

  const handleColumnDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleColumnDrop = (e: React.DragEvent, targetColumnId: string) => {
    e.preventDefault();
    
    if (!draggedColumn || draggedColumn === targetColumnId) {
      setDraggedColumn(null);
      setDragOverColumn(null);
      return;
    }

    const draggedIndex = columnOrder.findIndex(col => col.id === draggedColumn);
    const targetIndex = columnOrder.findIndex(col => col.id === targetColumnId);

    if (draggedIndex !== -1 && targetIndex !== -1) {
      const newColumnOrder = [...columnOrder];
      const [draggedItem] = newColumnOrder.splice(draggedIndex, 1);
      newColumnOrder.splice(targetIndex, 0, draggedItem);
      setColumnOrder(newColumnOrder);
    }

    setDraggedColumn(null);
    setDragOverColumn(null);
  };

  // Функция для рендеринга поля в зависимости от типа столбца
  const renderField = (product: Product, columnId: string, isCalculating: boolean, colorScheme: any) => {
    switch (columnId) {
      case 'price':
        return (
          <div>
            <div className="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden h-8">
              <button
                onClick={() => adjustPrice(product.id, -10)}
                className="w-6 h-full bg-red-100 hover:bg-red-200 active:bg-red-300 flex items-center justify-center transition-colors duration-200 flex-shrink-0 border-r border-gray-300"
              >
                <ChevronDown className="w-3 h-3 text-red-600" />
              </button>
              <input
                type="text"
                inputMode="decimal"
                placeholder="100"
                value={product.price}
                onChange={(e) => handlePriceChange(product.id, e.target.value)}
                onKeyDown={handleKeyPress}
                className={`flex-1 h-full px-1 text-xs font-semibold transition-all duration-200 outline-none text-center border-0 min-w-0 ${
                  isCalculating && (product.calculationMode === 'reverse' || product.calculationMode === 'weight') ? 'bg-yellow-100 animate-pulse' : 'bg-white'
                }`}
                style={{ fontSize: '11px' }}
              />
              <button
                onClick={() => adjustPrice(product.id, 10)}
                className="w-6 h-full bg-green-100 hover:bg-green-200 active:bg-green-300 flex items-center justify-center transition-colors duration-200 flex-shrink-0 border-l border-gray-300"
              >
                <ChevronUp className="w-3 h-3 text-green-600" />
              </button>
            </div>
            
            {/* Конвертированная цена - ТОЛЬКО при активной конвертации */}
            {isConversionActive && selectedCurrency.code !== targetCurrency.code && parseFormattedNumber(product.price) > 0 && !isCalculating && (
              <div className="text-center mt-1">
                <div className="text-xs text-gray-500 leading-tight" style={{ fontSize: '10px' }}>
                  {targetCurrency.symbol}{formatConvertedPrice(parseFormattedNumber(product.price))}
                </div>
              </div>
            )}
          </div>
        );

      case 'weight':
        return (
          <div className="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden h-8">
            <button
              onClick={() => adjustWeight(product.id, -100)}
              className="w-6 h-full bg-red-100 hover:bg-red-200 active:bg-red-300 flex items-center justify-center transition-colors duration-200 flex-shrink-0 border-r border-gray-300"
            >
              <ChevronDown className="w-3 h-3 text-red-600" />
            </button>
            <input
              type="text"
              inputMode="decimal"
              placeholder="500"
              value={product.weight}
              onChange={(e) => handleWeightChange(product.id, e.target.value)}
              onKeyDown={handleKeyPress}
              className={`flex-1 h-full px-1 text-xs font-semibold transition-all duration-200 outline-none text-center border-0 min-w-0 ${
                isCalculating && product.calculationMode === 'weight' ? 'bg-yellow-100 animate-pulse' : 'bg-white'
              }`}
              style={{ fontSize: '11px' }}
            />
            <button
              onClick={() => adjustWeight(product.id, 100)}
              className="w-6 h-full bg-green-100 hover:bg-green-200 active:bg-green-300 flex items-center justify-center transition-colors duration-200 flex-shrink-0 border-l border-gray-300"
            >
              <ChevronUp className="w-3 h-3 text-green-600" />
            </button>
          </div>
        );

      case 'pricePerKg':
        return (
          <div>
            <div className="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden h-8">
              <button
                onClick={() => adjustPricePerKg(product.id, -10)}
                className="w-6 h-full bg-red-100 hover:bg-red-200 active:bg-red-300 flex items-center justify-center transition-colors duration-200 flex-shrink-0 border-r border-gray-300"
              >
                <ChevronDown className="w-3 h-3 text-red-600" />
              </button>
              <input
                type="text"
                inputMode="decimal"
                placeholder="200"
                value={product.pricePerKgInput || (product.pricePerKg > 0 && !product.pricePerKgInput ? formatPriceWithComma(product.pricePerKg).replace(/\s/g, ' ') : '')}
                onChange={(e) => handlePricePerKgChange(product.id, e.target.value)}
                onKeyDown={handleKeyPress}
                className={`flex-1 h-full px-1 text-xs font-semibold transition-all duration-200 outline-none text-center border-0 min-w-0 ${
                  isCalculating ? 'bg-yellow-100 animate-pulse' : 'bg-white'
                } ${colorScheme.text}`}
                style={{ fontSize: '11px' }}
              />
              <button
                onClick={() => adjustPricePerKg(product.id, 10)}
                className="w-6 h-full bg-green-100 hover:bg-green-200 active:bg-green-300 flex items-center justify-center transition-colors duration-200 flex-shrink-0 border-l border-gray-300"
              >
                <ChevronUp className="w-3 h-3 text-green-600" />
              </button>
            </div>
            
            {/* Конвертированная цена за кг - ТОЛЬКО при активной конвертации */}
            {isConversionActive && selectedCurrency.code !== targetCurrency.code && product.pricePerKg > 0 && !isCalculating && (
              <div className="text-center mt-1">
                <div className="text-xs text-gray-500 leading-tight" style={{ fontSize: '10px' }}>
                  {targetCurrency.symbol}{formatConvertedPrice(product.pricePerKg)}
                </div>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Заголовок с брендингом и функциями поделиться */}
      <div className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-full mx-auto px-2 py-3">
          {/* Кнопки действий сверху */}
          <div className="flex justify-center gap-2 mb-3">
            <button
              onClick={addToBookmarks}
              className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-lg transition-colors duration-200 shadow-sm"
            >
              <Bookmark className="w-3 h-3" />
              <span className="hidden sm:inline">Добавить в закладки</span>
              <span className="sm:hidden">Закладки</span>
            </button>
            <button
              onClick={shareApp}
              className="flex items-center gap-1 px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white text-xs rounded-lg transition-colors duration-200 shadow-sm"
            >
              <Share2 className="w-3 h-3" />
              <span className="hidden sm:inline">Поделиться</span>
              <span className="sm:hidden">Поделиться</span>
            </button>
            <button
              onClick={() => window.open('https://t.me/share/url?url=' + encodeURIComponent(window.location.href) + '&text=' + encodeURIComponent('Удобный калькулятор для сравнения цен за килограмм'), '_blank')}
              className="flex items-center gap-1 px-3 py-1.5 bg-blue-400 hover:bg-blue-500 text-white text-xs rounded-lg transition-colors duration-200 shadow-sm"
            >
              <Send className="w-3 h-3" />
              <span className="hidden sm:inline">Telegram</span>
              <span className="sm:hidden">TG</span>
            </button>
          </div>

          <div className="text-center">
            <div className="text-xl font-bold text-red-500 mb-1">
              Pomidollar.ru
            </div>
            <h1 className="text-2xl font-bold text-gray-800 mb-1 leading-tight px-4">
              Калькулятор стоимости товара
            </h1>
            <div className="text-xs text-gray-500 leading-tight">
              Расчёт цены за килограмм / Сравнение и Конвертация
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-full mx-auto px-1 py-3">
        {/* Заголовок таблицы с улучшенным перетаскиванием для мобильных и кнопками сортировки */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-1 mb-3">
          <div className="flex items-center">
            <div className="w-5 flex items-center justify-center flex-shrink-0">
              <Hash className="w-3 h-3 text-gray-500" />
            </div>
            
            {columnOrder.map((column, index) => (
              <div
                key={column.id}
                data-column-id={column.id}
                draggable
                onDragStart={(e) => handleColumnDragStart(e, column.id)}
                onDragOver={(e) => handleColumnDragOver(e, column.id)}
                onDragLeave={handleColumnDragLeave}
                onDrop={(e) => handleColumnDrop(e, column.id)}
                onTouchStart={(e) => handleColumnTouchStart(e, column.id)}
                onTouchMove={(e) => handleColumnTouchMove(e, column.id)}
                onTouchEnd={(e) => handleColumnTouchEnd(e, column.id)}
                className={`${column.width} flex items-center justify-center space-x-1 mx-0.5 cursor-move transition-all duration-300 rounded-md p-1 select-none ${
                  draggedColumn === column.id ? 'opacity-50 scale-95 bg-blue-200 shadow-lg z-50' : ''
                } ${
                  dragOverColumn === column.id ? 'bg-blue-100 ring-2 ring-blue-300 scale-105' : 'hover:bg-gray-50'
                } ${
                  longPressTriggered && draggedColumn === column.id ? 'animate-pulse' : ''
                }`}
                style={
                  draggedColumn === column.id && isDragging
                    ? {
                        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
                        zIndex: 1000,
                        position: 'relative'
                      }
                    : {}
                }
              >
                <GripVertical className={`w-3 h-3 transition-colors duration-200 ${
                  longPressTriggered && draggedColumn === column.id ? 'text-blue-600' : 'text-gray-400'
                }`} />
                {column.id === 'price' && getCurrencyIcon(isConversionActive ? selectedCurrency : currencies[0])}
                {column.id !== 'price' && column.icon}
                <span className="text-xs text-gray-600 text-center leading-tight flex-1" style={{ fontSize: '10px' }}>
                  {column.label}
                </span>
                {/* Кнопка сортировки */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSort(column.id as SortField);
                  }}
                  className={`w-4 h-4 flex items-center justify-center rounded transition-colors duration-200 ${
                    sortField === column.id 
                      ? 'bg-blue-500 text-white' 
                      : 'bg-gray-200 hover:bg-gray-300 text-gray-600'
                  }`}
                  title={`Сортировать по ${column.label.toLowerCase()}`}
                >
                  <ArrowUpDown 
                    className={`w-2 h-2 transition-transform duration-200 ${
                      sortField === column.id && sortDirection === 'desc' ? 'rotate-180' : ''
                    }`} 
                  />
                </button>
              </div>
            ))}
            
            <div className="w-5 flex items-center justify-center flex-shrink-0">
              <Trash2 className="w-3 h-3 text-gray-400" />
            </div>
          </div>
        </div>

        {/* Продукты с улучшенной градиентной окраской - оптимизированные для длинных чисел */}
        <div className="space-y-1">
          {getSortedProducts().map((product, index) => {
            const rank = getProductRank(product);
            const validProducts = products.filter(p => p.pricePerKg > 0);
            const colorScheme = getGradientColor(product, validProducts);
            const isCalculating = product.isCalculating;
            
            return (
              <div
                key={product.id}
                className={`transition-all duration-[1200ms] ease-out transform ${
                  colorScheme.border
                } ${colorScheme.background} ${colorScheme.ring} ${colorScheme.scale} ${
                  isCalculating ? 'opacity-80' : 'opacity-100'
                } rounded-lg shadow-sm border-2 ${
                  isDragging ? 'pointer-events-none' : ''
                }`}
                style={{
                  zIndex: colorScheme.zIndex,
                  ...colorScheme.customStyle
                }}
              >
                <div className="p-1">
                  {/* Одна строка со всеми элементами - максимально оптимизированная для мобильных */}
                  <div className="flex items-center">
                    {/* Номер с динамической окраской - прижат к левому краю */}
                    <div className={`w-5 h-8 flex items-center justify-center font-bold text-xs rounded-md transition-all duration-1200 flex-shrink-0 shadow-sm mr-0.5 ${
                      colorScheme.numberBg
                    } ${colorScheme.numberText}`}>
                      {rank || index + 1}
                    </div>

                    {/* Динамические поля в соответствии с порядком столбцов - расширенные */}
                    {columnOrder.map((column) => (
                      <div 
                        key={column.id} 
                        className={`${column.width} min-w-0 mx-0.5 transition-all duration-300 ${
                          draggedColumn === column.id ? 'opacity-50 scale-95' : ''
                        } ${
                          dragOverColumn === column.id ? 'scale-105' : ''
                        }`}
                      >
                        {renderField(product, column.id, isCalculating, colorScheme)}
                      </div>
                    ))}

                    {/* Кнопка удаления - прижата к правому краю */}
                    <div className="flex-shrink-0 ml-0.5">
                      {products.length > 1 ? (
                        <button
                          onClick={() => removeProduct(product.id)}
                          className="w-5 h-8 bg-red-400 hover:bg-red-500 active:bg-red-600 border border-red-500 rounded-lg flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md"
                        >
                          <Trash2 className="w-3 h-3 text-white" />
                        </button>
                      ) : (
                        <div className="w-5 h-8"></div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Кнопка добавления продукта */}
        <div className="flex justify-center pt-3">
          <button
            onClick={addProduct}
            className="w-5 h-8 bg-green-400 hover:bg-green-500 active:bg-green-600 border border-green-500 rounded-lg flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md"
          >
            <Plus className="w-3 h-3 text-white" />
          </button>
        </div>

        {/* Блок конвертации валют - неактивный по умолчанию - компактный */}
        <div 
          className={`rounded-lg shadow-sm border border-gray-200 p-2 mt-4 cursor-pointer transition-all duration-300 ${
            isConversionActive 
              ? 'bg-white opacity-100 ring-2 ring-indigo-300' 
              : 'bg-gray-50 opacity-60 hover:opacity-80'
          }`}
          onClick={toggleConversion}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-medium text-gray-700">
              {isConversionActive ? '🔄 Конвертация активна' : '💱 Нажмите для активации конвертации'}
            </div>
            {isConversionActive && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsConversionActive(false);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* Первая валюта */}
            <div className="flex items-center space-x-1 flex-1">
              <select
                value={selectedCurrency.code}
                onChange={(e) => {
                  const currency = currencies.find(c => c.code === e.target.value);
                  if (currency) setSelectedCurrency(currency);
                }}
                className={`flex-1 p-1.5 text-sm border border-gray-300 rounded-lg outline-none ${
                  isConversionActive ? 'bg-white focus:border-indigo-400' : 'bg-gray-100 cursor-pointer'
                }`}
                disabled={!isConversionActive}
                onClick={(e) => e.stopPropagation()}
              >
                {currencies.map(currency => (
                  <option key={currency.code} value={currency.code}>
                    {currency.flag} {currency.code}
                  </option>
                ))}
              </select>
            </div>

            {/* Кнопка переключения валют */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (isConversionActive) swapCurrencies();
              }}
              className={`w-8 h-8 border rounded-lg flex items-center justify-center transition-all duration-200 flex-shrink-0 ${
                isConversionActive 
                  ? 'bg-indigo-100 hover:bg-indigo-200 active:bg-indigo-300 border-indigo-300 transform hover:scale-105 active:scale-95' 
                  : 'bg-gray-100 border-gray-300 cursor-pointer'
              }`}
              disabled={!isConversionActive}
              title="Поменять валюты местами"
            >
              <ArrowLeftRight className={`w-3 h-3 ${isConversionActive ? 'text-indigo-600' : 'text-gray-400'}`} />
            </button>

            {/* Вторая валюта */}
            <div className="flex items-center space-x-1 flex-1">
              <select
                value={targetCurrency.code}
                onChange={(e) => {
                  const currency = currencies.find(c => c.code === e.target.value);
                  if (currency) setTargetCurrency(currency);
                }}
                className={`flex-1 p-1.5 text-sm border border-gray-300 rounded-lg outline-none ${
                  isConversionActive ? 'bg-white focus:border-indigo-400' : 'bg-gray-100 cursor-pointer'
                }`}
                disabled={!isConversionActive}
                onClick={(e) => e.stopPropagation()}
              >
                {currencies.map(currency => (
                  <option key={currency.code} value={currency.code}>
                    {currency.flag} {currency.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Курс обмена - только при активной конвертации - компактный */}
          {isConversionActive && exchangeRates[targetCurrency.code] && selectedCurrency.code !== targetCurrency.code && (
            <div className="mt-2 p-1.5 bg-gray-50 rounded-lg text-center">
              <div className="text-xs text-gray-600">
                Cash rate: 1 {selectedCurrency.symbol} = {exchangeRates[targetCurrency.code].toLocaleString('ru-RU')} {targetCurrency.symbol}
                {isLoadingRates && <span className="ml-2 text-indigo-500">⟳</span>}
              </div>
            </div>
          )}
        </div>

        {/* Подсказка по перетаскиванию столбцов - обновленная для мобильных */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 mt-3">
          <div className="flex items-center space-x-2">
            <GripVertical className="w-4 h-4 text-blue-600" />
            <span className="text-sm text-blue-700">
              <span className="hidden sm:inline">Перетащите заголовки столбцов для изменения порядка полей</span>
              <span className="sm:hidden">Долгое нажатие на заголовок + перетаскивание для изменения порядка</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;