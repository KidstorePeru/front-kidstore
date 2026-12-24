export interface Product {
  id:             string;
  slug:           string;
  tab?:           string;
  name:           string;
  nameEN?:        string;
  description:    string;
  descriptionEN?: string;
  price:          number;
  priceOld?:      number;
  currency:       string;
  amount:         string;
  amountEN?:      string;
  image?:         string;
  badge?:         string;
  discount?:      number;
  region?:        string;
}

export interface Game {
  id:       string;
  name:     string;
  slug:     string;
  image:    string;
  banner?:  string;
  /** Dónde lleva la portada el nombre del juego: ni los recortes ni las etiquetas lo tapan. */
  logoAt?:  "top" | "bottom";
  category: string;
  tags?:    string[];
  popular?:  boolean;
  featured?: boolean;
  products:  Product[];
}

export interface Category {
  id:      string;
  name:    string;
  nameEN?: string;
  slug:    string;
}
